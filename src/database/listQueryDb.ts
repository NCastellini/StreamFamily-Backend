import {
  cast,
  col,
  fn,
  literal,
  Op,
  where,
  type IncludeOptions,
  type Model,
  type ModelStatic,
  type WhereOptions,
} from 'sequelize';
import type { ListResult } from '../types/api.types';
import { parseListQuery, type ListQueryOptions } from '../utils/listQuery';
import { sequelize } from './connection';

/*
 * listQuery sobre la base: mismo contrato que el de memoria (page, limit, sortBy, order, q,
 * filtros y meta), pero recibe un modelo en lugar de un array.
 *
 *   return listQueryDb(PagoModel, req.query, {
 *     searchFields: ['estado'],
 *     filterFields: ['suscripcionId', 'estado'],
 *     sortFields: ['id', 'fecha', 'monto'],
 *     defaultSortBy: 'id',
 *     where: { suscripcionId: idsVisibles },
 *   });
 *
 * Diferencias con el de memoria:
 *   - Solo se filtra y ordena por los campos declarados: nunca por todos, para no exponer
 *     columnas internas como passwordHash.
 *   - Los permisos y rangos de fechas van en `where`, así meta.total queda correcto.
 *   - Ante un empate se ordena por id, para que la paginación sea estable.
 */

export interface ListQueryDbOptions<M extends Model, T extends object> extends ListQueryOptions<T> {
  /** Condiciones fijas que se suman a las del query: permisos, rangos, etc. */
  where?: WhereOptions;
  include?: IncludeOptions[];
  /** Arma cada registro de la respuesta. Obligatorio si el modelo tiene columnas internas. */
  transformar?: (fila: M) => T;
}

const MAX_INTEGER = 2_147_483_647;

/** Tipo de Sequelize de una columna: 'INTEGER', 'STRING', 'ENUM', etc. */
function tipoDe<M extends Model>(modelo: ModelStatic<M>, campo: string): string {
  const atributos: Record<string, { type: unknown }> = modelo.getAttributes();
  const atributo = atributos[campo];
  // Es un error de programación: los campos los define cada service, no el usuario.
  if (!atributo) throw new Error(`${modelo.name} no tiene la columna ${campo}`);
  return (atributo.type as { key: string }).key;
}

/** La columna como el texto que ve el usuario en la API, para buscar y comparar. */
function comoTexto<M extends Model>(modelo: ModelStatic<M>, campo: string) {
  const columna = col(`${modelo.name}.${campo}`);
  switch (tipoDe(modelo, campo)) {
    case 'DECIMAL':
      return cast(fn('trim_scale', columna), 'text'); // 4500.00 → 4500
    case 'DATEONLY':
      return fn('to_char', columna, 'YYYY-MM-DD');
    case 'DATE':
      return fn('to_char', fn('timezone', 'UTC', columna), 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"');
    default:
      return cast(columna, 'text');
  }
}

/** PostgreSQL no admite el carácter nulo en un texto, así que no puede haber coincidencias. */
const esBuscable = (valor: string): boolean => !valor.includes('\0');

/**
 * Valor del usuario, escapado y normalizado. Se escapa acá porque fn() duplica los $ de los
 * textos que recibe, y una búsqueda como "$5" no encontraría nada.
 */
const normalizado = (valor: string) => fn('normalizar_texto', literal(sequelize.escape(valor)));

const SIN_RESULTADOS = literal('false');

/** Un valor inválido para la columna no es un error: no coincide con ningún registro. */
function condicionFiltro<M extends Model>(modelo: ModelStatic<M>, campo: string, valor: string) {
  if (!esBuscable(valor)) return SIN_RESULTADOS;
  if (tipoDe(modelo, campo) === 'INTEGER') {
    const numero = Number(valor);
    const esValido = String(numero) === valor && Number.isInteger(numero);
    if (!esValido || Math.abs(numero) > MAX_INTEGER) return SIN_RESULTADOS;
    return where(col(`${modelo.name}.${campo}`), Op.eq, numero);
  }
  // Como texto, un enum o una fecha que no existen no producen un error de tipo.
  const columna = fn('normalizar_texto', comoTexto(modelo, campo));
  return where(columna, Op.eq, normalizado(valor));
}

/** "Contiene", con strpos en lugar de LIKE: así % y _ se buscan como cualquier otro carácter. */
function condicionBusqueda<M extends Model>(
  modelo: ModelStatic<M>,
  campos: readonly string[],
  q: string,
) {
  if (!esBuscable(q)) return SIN_RESULTADOS;
  const buscado = normalizado(q);
  return {
    [Op.or]: campos.map((campo) =>
      where(fn('strpos', fn('normalizar_texto', comoTexto(modelo, campo)), buscado), Op.gt, 0),
    ),
  };
}

/** Los nulos van al final en ambos sentidos. `campo` ya pasó por la lista de permitidos. */
function ordenPor<M extends Model>(
  modelo: ModelStatic<M>,
  campo: string,
  order: 'asc' | 'desc',
): [ReturnType<typeof literal>, string] {
  const columna = `"${modelo.name}"."${campo}"`;
  const esTexto = ['STRING', 'ENUM', 'UUID'].includes(tipoDe(modelo, campo));
  return [
    literal(esTexto ? `${columna}::text COLLATE es_natural` : columna),
    order === 'desc' ? 'DESC NULLS LAST' : 'ASC NULLS LAST',
  ];
}

export async function listQueryDb<M extends Model, T extends object = M['_attributes']>(
  modelo: ModelStatic<M>,
  rawQuery: Record<string, unknown>,
  options: ListQueryDbOptions<M, NoInfer<T>>,
): Promise<ListResult<T>> {
  const { searchFields = [], where: base, include, transformar } = options;
  const { page, limit, sortBy, order, q, filters } = parseListQuery<T>(rawQuery, options);

  const condiciones: WhereOptions[] = base ? [base] : [];
  for (const [campo, valor] of Object.entries<string | undefined>(filters)) {
    if (valor !== undefined) condiciones.push(condicionFiltro(modelo, campo, valor));
  }
  if (q !== undefined && searchFields.length > 0) {
    condiciones.push(condicionBusqueda(modelo, searchFields, q));
  }

  const { rows, count } = await modelo.findAndCountAll({
    where: { [Op.and]: condiciones },
    include,
    distinct: true, // con include, cuenta registros y no filas del JOIN
    order: [
      ...(sortBy ? [ordenPor(modelo, sortBy, order)] : []),
      ...(sortBy === 'id' ? [] : [ordenPor(modelo, 'id', 'asc')]),
    ],
    limit,
    offset: (page - 1) * limit,
  });

  return {
    data: rows.map((fila) => (transformar ? transformar(fila) : fila.toJSON<T>())),
    meta: { page, limit, total: count, totalPages: Math.ceil(count / limit) },
  };
}
