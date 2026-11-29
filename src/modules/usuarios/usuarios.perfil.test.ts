import assert from 'node:assert/strict';
import type { Server } from 'node:http';
import { after, before, test } from 'node:test';
import { app } from '../../app';
import type { ApiResponse } from '../../types/api.types';
import { login } from '../auth/auth.service';
import type { UsuarioPublico } from './usuarios.types';

let server: Server;
let baseUrl: string;
let adminToken: string;
let clienteToken: string;

before(async () => {
  await new Promise<void>((resolve, reject) => {
    server = app.listen(0, '127.0.0.1', (error) => (error ? reject(error) : resolve()));
  });
  const address = server.address();
  assert.ok(address && typeof address !== 'string');
  baseUrl = `http://127.0.0.1:${address.port}/api/v1/usuarios`;
  adminToken = (await login({ identifier: 'lucia.fernandez', password: 'AdminDemo123!' })).token;
  clienteToken = (await login({ identifier: 'martin.gomez', password: 'ClienteDemo123!' })).token;
});

after(async () => {
  await new Promise<void>((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
    server.closeAllConnections();
  });
});

async function request(path: string, method: string, token?: string, body?: unknown) {
  const response = await fetch(baseUrl + path, {
    method,
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  const data = (await response.json()) as ApiResponse<UsuarioPublico>;
  assert.equal(data.code, response.status);
  assert.ok(!JSON.stringify(data).includes('passwordHash'));
  assert.ok(!JSON.stringify(data).includes('"password":'));
  return { status: response.status, body: data };
}

test('Perfil propio: autenticación, permisos y actualización', async (t) => {
  await t.test(
    'Cambio de contraseña simulado no modifica credenciales ni acepta datos',
    async () => {
      const ruta = '/me/cambio-password-simulado';
      assert.equal((await request(ruta, 'POST')).status, 401);
      assert.equal((await request(ruta, 'POST', 'invalido')).status, 401);
      for (const token of [adminToken, clienteToken]) {
        for (const body of [undefined, {}]) {
          const result = await request(ruta, 'POST', token, body);
          assert.equal(result.status, 200);
          assert.equal(result.body.data, null);
          assert.match(result.body.msg, /simulaci[oó]n/i);
          assert.match(result.body.msg, /no fue modificada/i);
        }
        for (const body of [{ id: 1 }, { password: 'nueva' }, { nuevaPassword: 'nueva' }, []]) {
          assert.equal((await request(ruta, 'POST', token, body)).status, 400);
        }
        assert.equal((await request('/me', 'GET', token)).status, 200);
      }
      assert.equal(
        (await login({ identifier: 'lucia.fernandez', password: 'AdminDemo123!' })).user.id,
        1,
      );
      assert.equal(
        (await login({ identifier: 'martin.gomez', password: 'ClienteDemo123!' })).user.id,
        2,
      );
      assert.equal((await request('/1/reset-password', 'POST', clienteToken)).status, 403);
    },
  );

  await t.test('Requiere un token válido y devuelve solo el usuario autenticado', async () => {
    for (const method of ['GET', 'PATCH']) {
      assert.equal((await request('/me', method)).status, 401);
      assert.equal((await request('/me', method, 'invalido')).status, 401);
    }
    assert.equal((await request('/me', 'GET', adminToken)).body.data.id, 1);
    assert.equal((await request('/me', 'GET', clienteToken)).body.data.id, 2);
    assert.equal((await request('/me', 'GET', adminToken)).body.data.monedaReferencia, 'ARS');
    assert.equal((await request('/me', 'GET', clienteToken)).body.data.monedaReferencia, 'ARS');
    assert.equal((await request('/1', 'GET', clienteToken)).status, 403);
    assert.equal((await request('/1', 'PATCH', clienteToken, { nombre: 'Otro' })).status, 403);
  });

  await t.test('Preferencia de moneda propia, validación y aislamiento', async () => {
    const usd = await request('/me', 'PATCH', clienteToken, { monedaReferencia: 'USD' });
    assert.equal(usd.status, 200);
    assert.equal(usd.body.data.monedaReferencia, 'USD');
    assert.equal((await request('/me', 'GET', clienteToken)).body.data.monedaReferencia, 'USD');
    assert.equal((await request('/me', 'GET', adminToken)).body.data.monedaReferencia, 'ARS');
    const antes = (await request('/me', 'GET', clienteToken)).body.data;
    for (const monedaReferencia of ['EUR', 'ars', '', null, 123]) {
      const result = await request('/me', 'PATCH', clienteToken, {
        nombre: 'No guardar',
        monedaReferencia,
      });
      assert.equal(result.status, 400);
      assert.deepEqual((await request('/me', 'GET', clienteToken)).body.data, antes);
    }
    const ars = await request('/me', 'PATCH', clienteToken, { monedaReferencia: 'ARS' });
    assert.equal(ars.body.data.monedaReferencia, 'ARS');
  });

  await t.test('Admin y cliente actualizan solo su propio perfil', async () => {
    const admin = await request('/me', 'PATCH', adminToken, { nombre: ' Lucía prueba ' });
    assert.equal(admin.status, 200);
    assert.equal(admin.body.data.id, 1);
    assert.equal(admin.body.data.nombre, 'Lucía prueba');
    const cliente = await request('/me', 'PATCH', clienteToken, {
      nombre: ' Martín prueba ',
      apellido: ' Prueba ',
      email: ' PERFIL@streamfamily.example ',
    });
    assert.equal(cliente.status, 200);
    assert.equal(cliente.body.data.id, 2);
    assert.equal(cliente.body.data.nombre, 'Martín prueba');
    assert.equal(cliente.body.data.apellido, 'Prueba');
    assert.equal(cliente.body.data.email, 'perfil@streamfamily.example');
    assert.equal((await request('/me', 'GET', adminToken)).body.data.nombre, 'Lucía prueba');
    assert.equal(
      (await request('/me', 'GET', clienteToken)).body.data.email,
      cliente.body.data.email,
    );
  });

  await t.test(
    'Valida campos y rechaza cambios prohibidos sin aplicar modificaciones',
    async () => {
      const original = (await request('/me', 'GET', clienteToken)).body.data;
      for (const body of [
        {},
        null,
        [],
        { nombre: ' ' },
        { apellido: 123 },
        { email: 'invalido' },
        { nombre: 'No guardar', email: 'lucia.fernandez@streamfamily.example' },
        { nombre: 'No guardar', id: 1 },
        { rol: 'admin' },
        { estado: 'activo' },
        { username: 'otro' },
        { password: 'no-permitida' },
        { passwordHash: 'no-permitido' },
      ]) {
        const result = await request('/me', 'PATCH', clienteToken, body);
        assert.equal(
          result.status,
          body && 'email' in body && body.email === 'lucia.fernandez@streamfamily.example'
            ? 409
            : 400,
        );
        assert.deepEqual((await request('/me', 'GET', clienteToken)).body.data, original);
      }
      assert.equal((await request('/me/1', 'PATCH', clienteToken, { nombre: 'Otro' })).status, 403);
    },
  );
});
