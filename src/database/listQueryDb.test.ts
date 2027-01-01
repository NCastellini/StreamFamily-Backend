import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Op, type WhereOptions } from 'sequelize';
import type { Grupo } from '../modules/grupos/grupos.types';
import type { UsuarioPublico } from '../modules/usuarios/usuarios.types';
import { listQueryDb } from './listQueryDb';
import { GrupoModel, MedioPagoModel, PagoModel, SuscripcionModel, UsuarioModel } from './models';
import { usarBaseDeTests } from './testing/baseDeTests';

usarBaseDeTests();

type Query = Record<string, unknown>;

const ids = ({ data }: { data: { id: number }[] }): number[] => data.map(({ id }) => id);

const suscripciones = (query: Query, where?: WhereOptions) =>
  listQueryDb(SuscripcionModel, query, {
    searchFields: ['plataforma', 'plan'],
    filterFields: ['usuarioId', 'grupoId', 'moneda', 'estado', 'costo', 'fechaCobro'],
    sortFields: ['id', 'plataforma', 'plan', 'costo', 'estado', 'grupoId', 'fechaCobro'],
    defaultSortBy: 'id',
    where,
  });

const medios = (query: Query) =>
  listQueryDb(MedioPagoModel, query, {
    searchFields: ['nombre'],
    filterFields: ['tipo'],
    sortFields: ['id', 'nombre', 'ultimosDigitos'],
  });

test('pagina y arma meta, también fuera de rango y con valores inválidos', async () => {
  const pagina = await suscripciones({ page: '2', limit: '7' });
  assert.deepEqual(ids(pagina), [8, 9, 10, 11, 12, 13, 14]);
  assert.deepEqual(pagina.meta, { page: 2, limit: 7, total: 30, totalPages: 5 });

  const lejana = await suscripciones({ page: String(Number.MAX_SAFE_INTEGER), limit: '100' });
  assert.deepEqual(lejana.data, []);
  assert.equal(lejana.meta.total, 30);

  const invalida = await suscripciones({ page: '-1', limit: 'x', sortBy: 'nada', order: 'nada' });
  assert.deepEqual(ids(invalida), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
});

test('devuelve los registros con el formato de la API', async () => {
  const { data } = await suscripciones({ limit: '1' });
  assert.deepEqual(data, [
    {
      id: 1,
      plataforma: 'Netflix',
      plan: 'Premium',
      costo: 9999,
      moneda: 'ARS',
      frecuencia: 'mensual',
      fechaCobro: '2026-11-10',
      medioPagoId: 1,
      categoriaId: 1,
      grupoId: 1,
      usuarioId: 2,
      estado: 'activa',
      creadaEn: '2026-01-15T10:00:00.000Z',
    },
  ]);
});

test('filtra por valor exacto y combina filtros', async () => {
  assert.deepEqual(ids(await suscripciones({ usuarioId: '2' })), [1, 3, 29]);
  assert.deepEqual(ids(await suscripciones({ usuarioId: '2', costo: '9999' })), [1]);
  assert.deepEqual(ids(await suscripciones({ estado: 'PAUSADA' })), [9, 20]);
  assert.deepEqual(ids(await suscripciones({ costo: '5.99' })), [7]);
  assert.deepEqual(ids(await suscripciones({ fechaCobro: '2026-11-10' })), [1]);
});

test('un filtro inválido devuelve una lista vacía, no un error', async () => {
  const invalidos: Query[] = [
    { estado: 'xyz' },
    { estado: 'activa\0' },
    { usuarioId: 'abc' },
    { usuarioId: '2.5' },
    { usuarioId: '02' },
    { usuarioId: '-1' },
    { usuarioId: '99999999999999999999' },
    { usuarioId: "1' OR '1'='1" },
    { costo: 'caro' },
    { costo: 'NaN' },
    { fechaCobro: 'ayer' },
    { fechaCobro: '2026-02-30' },
  ];
  for (const query of invalidos) {
    const { data, meta } = await suscripciones(query);
    assert.deepEqual(data, [], JSON.stringify(query));
    assert.deepEqual(meta, { page: 1, limit: 10, total: 0, totalPages: 0 });
  }
});

test('ignora los campos que no están declarados', async () => {
  const { meta } = await suscripciones({ plataforma: 'Netflix', sortBy: 'creadaEn' });
  assert.equal(meta.total, 30);
});

test('busca sin distinguir mayúsculas ni tildes, también en fechas e importes', async () => {
  assert.deepEqual(ids(await suscripciones({ q: 'ESTANDAR' })), [4, 23]);
  assert.deepEqual(ids(await suscripciones({ q: 'nétflix' })), [1, 23]);

  const pagos = (q: string) =>
    listQueryDb(PagoModel, { q }, { searchFields: ['fecha', 'monto', 'estado'] });
  assert.deepEqual(ids(await pagos('2026-03-15')), [15]);
  assert.deepEqual(ids(await pagos('9.99')), [5, 15, 25, 35, 45]);
  // 4500.00 se ve como 4500: los ceros que agrega la base no se buscan.
  assert.deepEqual(ids(await pagos('.00')), []);
});

test('%, _ y otros caracteres especiales se buscan como texto', async () => {
  for (const q of ['%', '_', '\\', "'", '％', '\0', '$1', ':q', '?']) {
    assert.deepEqual(ids(await medios({ q })), [], JSON.stringify(q));
  }
  const medio = await MedioPagoModel.create({
    usuarioId: 2,
    nombre: "50%_off \\ d'Or $5 $$",
    tipo: 'billetera',
  });
  try {
    for (const q of ['%', '_', '50%_', '\\', "d'or", '$5', '$$', '$']) {
      assert.deepEqual(ids(await medios({ q })), [medio.id], q);
    }
  } finally {
    await medio.destroy();
  }
});

test('ordena textos en orden natural, sin distinguir mayúsculas ni tildes', async () => {
  const nombres = ['plan 10', 'Álamo', 'plan 2', 'nube', 'Ñandú', 'ALAMO', 'zeta'];
  const creados = await MedioPagoModel.bulkCreate(
    nombres.map((nombre) => ({ usuarioId: 1, nombre, tipo: 'billetera' as const })),
  );
  const primero = creados[0].id;
  const ordenados = async (order: string): Promise<string[]> => {
    const { data } = await listQueryDb(
      MedioPagoModel,
      { sortBy: 'nombre', order },
      { sortFields: ['nombre'], where: { id: { [Op.gte]: primero } } },
    );
    return data.map(({ nombre }) => nombre);
  };
  try {
    // Álamo y ALAMO empatan: en los dos sentidos queda primero el de menor id.
    const asc = ['Álamo', 'ALAMO', 'nube', 'Ñandú', 'plan 2', 'plan 10', 'zeta'];
    const desc = ['zeta', 'plan 10', 'plan 2', 'Ñandú', 'nube', 'Álamo', 'ALAMO'];
    assert.deepEqual(await ordenados('asc'), asc);
    assert.deepEqual(await ordenados('desc'), desc);
  } finally {
    await MedioPagoModel.destroy({ where: { id: { [Op.gte]: primero } } });
  }
});

test('los enums se ordenan alfabéticamente y los nulos van siempre al final', async () => {
  const porEstado = await suscripciones({ sortBy: 'estado', order: 'desc', limit: '5' });
  // pausada, cancelada, activa: no es el orden en que se declaró el enum
  assert.deepEqual(ids(porEstado), [9, 20, 18, 24, 1]);

  for (const order of ['asc', 'desc']) {
    const { data } = await suscripciones({ sortBy: 'grupoId', order, limit: '100' });
    const primerNulo = data.findIndex(({ grupoId }) => grupoId === null);
    assert.equal(primerNulo, 17, order);
    assert.ok(data.slice(primerNulo).every(({ grupoId }) => grupoId === null));
  }
});

test('con empates, las páginas no repiten ni omiten registros', async () => {
  const vistos: number[] = [];
  for (const page of ['1', '2', '3', '4', '5']) {
    vistos.push(
      ...ids(await medios({ sortBy: 'ultimosDigitos', order: 'desc', limit: '5', page })),
    );
  }
  assert.equal(vistos.length, 23);
  assert.equal(new Set(vistos).size, 23);
});

test('where se combina con el query y se refleja en meta.total', async () => {
  const where = { [Op.or]: [{ usuarioId: 2 }, { grupoId: 1 }] };
  const visibles = await suscripciones({}, where);
  assert.deepEqual(ids(visibles), [1, 3, 18, 29]);
  assert.equal(visibles.meta.total, 4);
  // El filtro del usuario nunca amplía lo que permite where.
  assert.deepEqual(ids(await suscripciones({ usuarioId: '3' }, where)), []);
  assert.deepEqual(ids(await suscripciones({ q: 'premium' }, where)), [1, 3]);
});

test('con include cuenta y pagina registros, no filas del JOIN', async () => {
  const resultado = await listQueryDb<GrupoModel, Grupo>(
    GrupoModel,
    { sortBy: 'nombre', order: 'desc', limit: '2', q: 'familia' },
    {
      searchFields: ['nombre'],
      sortFields: ['nombre'],
      include: [{ association: 'miembros', attributes: ['id'] }],
      transformar: ({ id, nombre, administradorId, creadoEn, miembros = [] }) => ({
        id,
        nombre,
        administradorId,
        miembros: miembros.map((miembro) => miembro.id).sort((a, b) => a - b),
        creadoEn,
      }),
    },
  );
  assert.deepEqual(resultado.meta, { page: 1, limit: 2, total: 3, totalPages: 2 });
  assert.deepEqual(
    resultado.data.map(({ nombre, miembros }) => [nombre, miembros]),
    [
      ['Familia Rodríguez', [3, 6, 10]],
      ['Familia Gómez', [2, 5, 14]],
    ],
  );
});

test('transformar evita devolver columnas internas', async () => {
  const { data } = await listQueryDb<UsuarioModel, Pick<UsuarioPublico, 'id' | 'email'>>(
    UsuarioModel,
    { passwordHash: 'x', sortBy: 'passwordHash', limit: '1' },
    { transformar: ({ id, email }) => ({ id, email }) },
  );
  assert.deepEqual(data, [{ id: 1, email: 'lucia.fernandez@streamfamily.example' }]);
});
