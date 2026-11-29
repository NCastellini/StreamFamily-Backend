import assert from 'node:assert/strict';
import type { Server } from 'node:http';
import { after, before, test } from 'node:test';
import { app } from '../../app';
import type { ApiResponse } from '../../types/api.types';
import { login } from '../auth/auth.service';
import * as suscripciones from '../suscripciones/suscripciones.service';
import { changeState } from '../usuarios/usuarios.service';
import type { CandidatoMiembro, Grupo, ResumenGrupo } from './grupos.types';

let server: Server;
let baseUrl: string;
let clientToken: string;
let adminToken: string;

before(async () => {
  await new Promise<void>((resolve, reject) => {
    server = app.listen(0, '127.0.0.1', (error) => {
      if (error) reject(error);
      else resolve();
    });
  });

  const address = server.address();
  assert.ok(address && typeof address !== 'string');
  baseUrl = `http://127.0.0.1:${address.port}/api/v1/grupos`;
  clientToken = (await login({ identifier: 'martin.gomez', password: 'ClienteDemo123!' })).token;
  adminToken = (await login({ identifier: 'lucia.fernandez', password: 'AdminDemo123!' })).token;
});

after(async () => {
  await new Promise<void>((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
    server.closeAllConnections();
  });
});

async function request<T>(
  path: string,
  method = 'GET',
  body?: unknown,
  token: string | null = adminToken,
): Promise<{ status: number; body: ApiResponse<T>; headers: Headers }> {
  const response = await fetch(baseUrl + path, {
    method,
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = (await response.json()) as ApiResponse<T>;
  assert.equal(data.code, response.status);
  return { status: response.status, body: data, headers: response.headers };
}

test('Resumen de Grupos: monedas, frecuencias y errores', async (t) => {
  await t.test('calcula ARS y frecuencia trimestral para el grupo 1', async () => {
    const result = await request<ResumenGrupo>('/1/resumen');
    assert.equal(result.status, 200);
    assert.deepEqual(result.body.data, {
      grupoId: 1,
      nombre: 'Familia Gómez',
      cantidadMiembros: 3,
      suscripcionesActivas: 3,
      subtotalMensual: { ARS: 21299, USD: 0 },
    });
    assert.equal(result.body.meta, undefined);
  });

  await t.test('calcula USD y frecuencias trimestral/anual para el grupo 4', async () => {
    const result = await request<ResumenGrupo>('/4/resumen');
    assert.equal(result.status, 200);
    assert.equal(result.body.data.suscripcionesActivas, 3);
    assert.deepEqual(result.body.data.subtotalMensual, { ARS: 0, USD: 31.65 });
  });

  await t.test('mantiene ARS y USD separados', async () => {
    const result = await request<ResumenGrupo>('/3/resumen');
    assert.deepEqual(result.body.data.subtotalMensual, { ARS: 6200, USD: 7 });
    assert.equal(result.body.data.suscripcionesActivas, 2);
  });

  await t.test('un grupo sin suscripciones devuelve totales en cero', async () => {
    const created = await request<Grupo>('', 'POST', {
      nombre: 'Grupo sin suscripciones',
      administradorId: 3,
      miembros: [3],
    });
    assert.equal(created.status, 201);

    const result = await request<ResumenGrupo>(`/${created.body.data.id}/resumen`);
    assert.equal(result.status, 200);
    assert.equal(result.body.data.suscripcionesActivas, 0);
    assert.deepEqual(result.body.data.subtotalMensual, { ARS: 0, USD: 0 });
  });

  await t.test('IDs inexistentes o inválidos devuelven 404 y 400', async () => {
    assert.equal((await request<null>('/999/resumen')).status, 404);
    assert.equal((await request<null>('/abc/resumen')).status, 400);
  });
});

test('Grupos: acceso por pertenencia y administración', async () => {
  const cliente = <T>(path: string, method = 'GET', body?: unknown) =>
    request<T>(path, method, body, clientToken);

  for (const query of ['', '?usuarioId=3']) {
    const result = await cliente<Grupo[]>(query);
    assert.equal(result.status, 200);
    assert.deepEqual(
      result.body.data.map((grupo) => grupo.id),
      [1],
    );
    assert.equal(result.body.meta?.total, 1);
  }

  const dto = { nombre: 'Grupo de prueba de permisos', administradorId: 3, miembros: [3, 2] };
  assert.equal((await cliente('/4')).status, 404);
  assert.equal((await cliente('/4/resumen')).status, 404);
  assert.equal((await cliente('/4', 'PATCH', { nombre: dto.nombre })).status, 404);
  assert.equal((await cliente('/4/miembros', 'POST', { usuarioId: 2 })).status, 404);
  assert.equal((await cliente('', 'POST', dto)).status, 403);

  const grupo = await request<Grupo>('', 'POST', dto);
  assert.equal(grupo.status, 201);
  const path = `/${grupo.body.data.id}`;
  assert.equal((await cliente(path + '/resumen')).status, 200);
  assert.equal((await cliente(path, 'PUT', dto)).status, 403);
  assert.equal((await cliente(path, 'PATCH', { nombre: 'Otro nombre' })).status, 403);
  assert.equal((await cliente(path, 'DELETE')).status, 403);
  assert.equal((await cliente(path + '/miembros', 'POST', { usuarioId: 5 })).status, 403);
  assert.equal((await cliente(path + '/miembros/3', 'DELETE')).status, 403);
  assert.equal((await cliente(path + '/miembros/2', 'DELETE')).status, 200);
  assert.equal((await cliente(path)).status, 404);
  assert.equal((await request(path, 'DELETE')).status, 200);

  const propio = await cliente<Grupo>('', 'POST', { ...dto, administradorId: 2 });
  assert.equal(propio.status, 201);
  const miGrupo = `/${propio.body.data.id}`;
  assert.equal((await cliente(miGrupo, 'PATCH', { nombre: 'Grupo editado' })).status, 200);
  assert.equal((await cliente(miGrupo + '/miembros', 'POST', { usuarioId: 5 })).status, 201);
  assert.equal((await cliente(miGrupo + '/miembros/5', 'DELETE')).status, 200);
  assert.equal((await cliente(miGrupo, 'DELETE')).status, 200);
});

test('la baja requiere desvincular incluso la última suscripción cancelada', async () => {
  const grupo = await request<Grupo>('', 'POST', {
    nombre: 'Grupo para probar la baja',
    administradorId: 3,
    miembros: [2, 3],
  });
  assert.equal(grupo.status, 201);
  const grupoId = grupo.body.data.id;
  const path = `/${grupoId}`;
  const suscripcion = suscripciones.create({
    plataforma: 'Streaming de prueba',
    plan: 'Básico',
    costo: 100,
    moneda: 'ARS',
    frecuencia: 'mensual',
    fechaCobro: '2026-12-01',
    medioPagoId: 1,
    categoriaId: 1,
    usuarioId: 3,
    grupoId,
    estado: 'activa',
  });

  assert.equal((await request('/4', 'DELETE', undefined, clientToken)).status, 404);
  assert.equal((await request(path, 'DELETE', undefined, clientToken)).status, 403);
  for (const estado of ['activa', 'pausada', 'cancelada'] as const) {
    const antes = { ...suscripciones.update(suscripcion.id, { estado }) };
    const baja = await request(path, 'DELETE');
    assert.equal(baja.status, 409);
    assert.match(baja.body.msg, /desvincul/i);
    assert.deepEqual((await request<Grupo>(path)).body.data, grupo.body.data);
    assert.deepEqual(suscripciones.getById(suscripcion.id), antes);
  }

  suscripciones.update(suscripcion.id, { grupoId: null });
  assert.equal((await request(path, 'DELETE')).status, 200);
  assert.equal((await request(path)).status, 404);
  assert.equal(suscripciones.getById(suscripcion.id).grupoId, null);
});

test('Grupos valida las cuentas antes de guardar altas, miembros y transferencias', async () => {
  const dto = { nombre: 'Prueba de cuentas', administradorId: 2, miembros: [2, 4, 15] };
  for (const invalido of [
    { miembros: [2, 999] },
    { administradorId: 999, miembros: [999] },
    { administradorId: 4, miembros: [4] },
  ]) {
    assert.equal((await request('', 'POST', { ...dto, ...invalido })).status, 400);
  }
  const alta = await request<Grupo>('', 'POST', dto, clientToken);
  assert.equal(alta.status, 201);
  const path = `/${alta.body.data.id}`;
  for (const cambio of [
    { miembros: [2, 3, 999] },
    { administradorId: 999 },
    { administradorId: 4 },
    { administradorId: 15 },
    { administradorId: 3, miembros: [2, 3] },
  ]) {
    assert.equal((await request(path, 'PATCH', cambio, clientToken)).status, 400);
  }
  assert.equal((await request(path + '/miembros', 'POST', { usuarioId: 999 })).status, 400);
  assert.deepEqual((await request<Grupo>(path)).body.data, alta.body.data);

  assert.equal(
    (await request(path, 'PATCH', { nombre: 'Nombre editado' }, clientToken)).status,
    200,
  );
  assert.equal((await request(path + '/miembros/4', 'DELETE', undefined, clientToken)).status, 200);
  assert.equal(
    (await request(path + '/miembros', 'POST', { usuarioId: 3 }, clientToken)).status,
    201,
  );
  const transferencia = await request<Grupo>(path, 'PATCH', { administradorId: 3 }, clientToken);
  assert.equal(transferencia.status, 200);
  assert.equal(transferencia.body.data.administradorId, 3);
  assert.equal(
    (await request(path + '/miembros', 'POST', { usuarioId: 999 }, clientToken)).status,
    403,
  );
});

test('la consulta previa devuelve solo la identidad y aplica los permisos del grupo', async () => {
  const antes = (await request<Grupo>('/1')).body.data;
  const path = '/1/miembros/candidatos/6';
  const miembroToken = (
    await login({ identifier: 'valentina.martinez', password: 'ClienteDemo123!' })
  ).token;

  for (const token of [clientToken, adminToken]) {
    const candidato = await request<CandidatoMiembro>(path, 'GET', undefined, token);
    assert.equal(candidato.status, 200);
    assert.equal(candidato.headers.get('cache-control'), 'no-store');
    assert.deepEqual(candidato.body.data, { id: 6, nombre: 'Mateo', apellido: 'Pérez' });
  }

  assert.equal((await request(path, 'GET', undefined, null)).status, 401);
  assert.equal((await request(path, 'GET', undefined, miembroToken)).status, 403);
  assert.equal(
    (await request('/4/miembros/candidatos/6', 'GET', undefined, clientToken)).status,
    404,
  );
  assert.equal((await request('/999/miembros/candidatos/6')).status, 404);

  const candidatos = '/1/miembros/candidatos';
  assert.equal((await request(`${candidatos}/abc`)).status, 400);
  assert.equal((await request(`${candidatos}/5`)).status, 409);
  const inexistente = await request<null>(`${candidatos}/999`);
  assert.equal(inexistente.status, 400);
  assert.equal(inexistente.body.data, null);
  for (const usuarioId of [4, 15]) {
    const noDisponible = await request<null>(`${candidatos}/${usuarioId}`);
    assert.equal(noDisponible.status, 400);
    assert.deepEqual(noDisponible.body, inexistente.body);
  }
  assert.deepEqual((await request<Grupo>('/1')).body.data, antes);
});

test('el alta vuelve a validar la cuenta y los permisos después de la consulta', async () => {
  const alta = await request<Grupo>(
    '',
    'POST',
    { nombre: 'Grupo para confirmar candidatos', administradorId: 2, miembros: [2, 3] },
    clientToken,
  );
  assert.equal(alta.status, 201);
  const path = `/${alta.body.data.id}`;
  const miembros = `${path}/miembros`;
  const candidato = `${miembros}/candidatos/6`;
  const incorporar = { usuarioId: 6 };

  try {
    assert.equal((await request(candidato, 'GET', undefined, clientToken)).status, 200);
    changeState(6, { estado: 'bloqueado' });
    try {
      assert.equal((await request(miembros, 'POST', incorporar, clientToken)).status, 400);
      assert.deepEqual((await request<Grupo>(path)).body.data.miembros, [2, 3]);
    } finally {
      changeState(6, { estado: 'activo' });
    }

    assert.equal((await request(candidato, 'GET', undefined, clientToken)).status, 200);
    assert.equal((await request(path, 'PATCH', { administradorId: 3 }, clientToken)).status, 200);
    assert.equal((await request(miembros, 'POST', incorporar, clientToken)).status, 403);
    assert.deepEqual((await request<Grupo>(path)).body.data.miembros, [2, 3]);

    const agregado = await request<Grupo>(miembros, 'POST', incorporar);
    assert.equal(agregado.status, 201);
    assert.deepEqual(agregado.body.data.miembros, [2, 3, 6]);
    assert.equal((await request(miembros, 'POST', incorporar)).status, 409);
  } finally {
    await request(path, 'DELETE');
  }
});
