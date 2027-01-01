import {
  BaseError,
  ConnectionError,
  DatabaseError,
  ForeignKeyConstraintError,
  UniqueConstraintError,
} from 'sequelize';

/*
 * Traduce los errores de Sequelize a una respuesta de la API.
 * Es una red de seguridad: los services validan antes y dan mensajes más precisos, pero dos
 * peticiones simultáneas pueden pasar esa validación y chocar recién en la base.
 */

interface ErrorTraducido {
  status: number;
  msg: string;
}

/** Datos que agrega PostgreSQL al error original */
interface ErrorPostgres {
  code?: string;
  constraint?: string;
  table?: string;
}

const MENSAJES_DUPLICADO: Record<string, string> = {
  usuarios_email_key: 'Ya existe un usuario con ese email',
  usuarios_username_key: 'Ya existe un usuario con ese username',
  categorias_nombre_unico: 'Ya existe una categoría con ese nombre',
  grupos_nombre_unico: 'Ya existe un grupo con ese nombre',
};

/** Valores que la base no puede guardar: los envió el cliente y no los frenó la validación. */
const CODIGOS_VALOR_INVALIDO = new Set([
  '22001', // texto demasiado largo para la columna
  '22003', // número fuera de rango
  '22007', // formato de fecha inválido
  '22008', // fecha fuera de rango
  '22021', // carácter no admitido
  '22P02', // texto que no corresponde al tipo de la columna
  '54000', // texto demasiado largo para un índice
]);

const postgres = (error: { parent: Error }): ErrorPostgres => error.parent as ErrorPostgres;

export const esErrorDeBase = (error: unknown): error is BaseError => error instanceof BaseError;

/** Los errores que no se reconocen quedan como un 500 genérico. */
export function traducirErrorDeBase(error: BaseError): ErrorTraducido {
  if (error instanceof UniqueConstraintError) {
    const { constraint = '' } = postgres(error);
    return {
      status: 409,
      msg: MENSAJES_DUPLICADO[constraint] ?? 'Ya existe un registro con esos datos',
    };
  }

  if (error instanceof ForeignKeyConstraintError) {
    if (/^\s*DELETE\b/i.test(error.sql)) {
      return { status: 409, msg: 'No se puede eliminar: el registro está en uso' };
    }
    // Alertas responde 422 ante una referencia inexistente; el resto de la API, 400.
    return {
      status: postgres(error).table === 'alertas' ? 422 : 400,
      msg: 'Uno de los registros indicados no existe',
    };
  }

  if (error instanceof ConnectionError) {
    return { status: 503, msg: 'La base de datos no está disponible. Intentá de nuevo más tarde.' };
  }

  if (error instanceof DatabaseError && CODIGOS_VALOR_INVALIDO.has(postgres(error).code ?? '')) {
    return { status: 400, msg: 'Uno de los valores enviados no es válido' };
  }

  return { status: 500, msg: 'Error interno del servidor' };
}

/** Detalle para el log, sin el SQL ni sus parámetros: pueden incluir hashes o datos personales. */
export function detalleParaLog(error: BaseError): string {
  const { code, constraint } = ((error as Partial<DatabaseError>).parent ?? {}) as ErrorPostgres;
  return `${error.name}: ${error.message}\n${error.stack ?? ''}\n  código: ${code ?? '-'} · restricción: ${constraint ?? '-'}`;
}
