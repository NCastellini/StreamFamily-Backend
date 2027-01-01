import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  QueryTypes,
  type Model,
  type ModelAttributeColumnOptions,
  type ModelStatic,
} from 'sequelize';
import { sequelize } from '../connection';
import { usarBaseDeTests } from '../testing/baseDeTests';
import * as modelos from './index';

const { GrupoModel, PagoModel, SuscripcionModel, UsuarioModel } = modelos;

usarBaseDeTests();

/** Tipo de PostgreSQL que le corresponde a cada tipo de Sequelize. */
const TIPOS: Record<string, string> = {
  INTEGER: 'integer',
  STRING: 'character varying',
  DECIMAL: 'numeric',
  DATEONLY: 'date',
  DATE: 'timestamp with time zone',
  UUID: 'uuid',
  ENUM: 'USER-DEFINED',
};

interface Columna {
  tabla: string;
  columna: string;
  tipo: string;
  nombreTipo: string;
  admiteNulos: boolean;
}

test('los modelos coinciden con el esquema que crean las migraciones', async () => {
  const columnas = await sequelize.query<Columna>(
    `SELECT table_name AS tabla, column_name AS columna, data_type AS tipo,
            udt_name AS "nombreTipo", is_nullable = 'YES' AS "admiteNulos"
       FROM information_schema.columns WHERE table_schema = 'public'`,
    { type: QueryTypes.SELECT },
  );
  const enums = await sequelize.query<{ nombre: string; valores: string[] }>(
    `SELECT t.typname AS nombre, array_agg(e.enumlabel::text ORDER BY e.enumsortorder) AS valores
       FROM pg_type t JOIN pg_enum e ON e.enumtypid = t.oid GROUP BY t.typname`,
    { type: QueryTypes.SELECT },
  );

  for (const modelo of Object.values(modelos) as ModelStatic<Model>[]) {
    const tabla = String(modelo.getTableName());
    const atributos: Record<string, ModelAttributeColumnOptions> = modelo.getAttributes();
    const propias = columnas.filter((columna) => columna.tabla === tabla);
    assert.deepEqual(
      Object.keys(atributos).sort(),
      propias.map(({ columna }) => columna).sort(),
      tabla,
    );

    for (const { columna, tipo, nombreTipo, admiteNulos } of propias) {
      const { allowNull, type } = atributos[columna];
      const { key, values } = type as unknown as { key: string; values?: string[] };
      const nombre = `${tabla}.${columna}`;
      assert.equal(TIPOS[key], tipo, nombre);
      if (columna !== 'id') assert.equal(allowNull, admiteNulos, nombre);
      if (key === 'ENUM') {
        assert.deepEqual(values, enums.find((e) => e.nombre === nombreTipo)?.valores, nombre);
      }
    }
  }
});

test('los importes salen como número, también en raw y en SUM', async () => {
  assert.equal((await SuscripcionModel.findByPk(7))?.costo, 5.99);
  assert.equal((await SuscripcionModel.findByPk(7, { raw: true }))?.costo, 5.99);
  // Pagos 5, 15, 25, 35 y 45
  assert.equal(await PagoModel.sum('monto', { where: { monto: 9.99 } }), 49.95);
});

test('las fechas conservan el formato de la API', async () => {
  const suscripcion = await SuscripcionModel.findByPk(1);
  const json = JSON.parse(JSON.stringify(suscripcion)) as Record<string, unknown>;

  assert.equal(json.fechaCobro, '2026-11-10');
  assert.equal(json.creadaEn, '2026-01-15T10:00:00.000Z');
  assert.equal(suscripcion?.creadaEn, '2026-01-15T10:00:00.000Z');
});

test('las asociaciones traen los registros relacionados', async () => {
  const grupo = await GrupoModel.findByPk(1, { include: ['administrador', 'miembros'] });
  assert.equal(grupo?.administrador?.username, 'martin.gomez');
  assert.deepEqual(
    grupo?.miembros?.map(({ id }) => id).sort((a, b) => a - b),
    [2, 5, 14],
  );

  const suscripcion = await SuscripcionModel.findByPk(1, {
    include: ['usuario', 'grupo', 'categoria', 'medioPago'],
  });
  assert.equal(suscripcion?.usuario?.id, 2);
  assert.equal(suscripcion?.grupo?.nombre, 'Familia Gómez');
  assert.equal(suscripcion?.categoria?.nombre, 'Video');
  assert.equal(suscripcion?.medioPago?.nombre, 'Visa Crédito');

  const usuario = await UsuarioModel.findByPk(2, {
    include: ['tokens', 'grupos', 'gruposAdministrados', 'mediosPago', 'suscripciones', 'alertas'],
  });
  const json = JSON.parse(JSON.stringify(usuario)) as Record<string, unknown[]>;
  assert.deepEqual(
    ['tokens', 'grupos', 'gruposAdministrados', 'mediosPago', 'suscripciones', 'alertas'].map(
      (relacion) => json[relacion].length,
    ),
    [0, 1, 1, 2, 3, 5],
  );
});
