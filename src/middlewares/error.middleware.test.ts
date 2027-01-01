import assert from 'node:assert/strict';
import type { Server } from 'node:http';
import { after, before, test, type TestContext } from 'node:test';
import express from 'express';
import { Sequelize } from 'sequelize';
import { sequelize } from '../database/connection';
import {
  AlertaModel,
  CategoriaModel,
  GrupoModel,
  SuscripcionModel,
  UsuarioModel,
} from '../database/models';
import { usarBaseDeTests } from '../database/testing/baseDeTests';
import { HttpError } from '../utils/HttpError';
import { errorHandler } from './error.middleware';

usarBaseDeTests();

let server: Server;
let accion: () => Promise<unknown>;

// App mínima: la ruta ejecuta la acción del test y el error pasa por el middleware real.
before(async () => {
  const app = express();
  app.get('/', async () => {
    await accion();
  });
  app.use(errorHandler);
  await new Promise<void>((resolve) => {
    server = app.listen(0, '127.0.0.1', () => resolve());
  });
});

after(() => {
  server.close();
});

async function responder(nueva: () => Promise<unknown>) {
  accion = nueva;
  const address = server.address();
  assert.ok(address && typeof address !== 'string');
  const respuesta = await fetch(`http://127.0.0.1:${address.port}/`);
  return { status: respuesta.status, body: (await respuesta.json()) as unknown };
}

async function verificar(nueva: () => Promise<unknown>, code: number, msg: string): Promise<void> {
  assert.deepEqual(await responder(nueva), { status: code, body: { msg, code, data: null } });
}

/** Reemplaza console.error durante el test y devuelve lo que se registró. */
function capturarLog(t: TestContext): () => string {
  const log = t.mock.method(console, 'error', () => undefined);
  return () => log.mock.calls.map(({ arguments: partes }) => partes.join(' ')).join('\n');
}

const usuario = {
  nombre: 'Nuevo',
  apellido: 'Usuario',
  email: 'nuevo@streamfamily.example',
  username: 'nuevo',
  passwordHash: 'hash-secreto',
  rol: 'cliente',
  estado: 'activo',
} as const;

const suscripcion = {
  plataforma: 'Netflix',
  plan: 'Básico',
  costo: 100,
  moneda: 'ARS',
  frecuencia: 'mensual',
  fechaCobro: '2027-01-10',
  estado: 'activa',
  usuarioId: 2,
  categoriaId: 1,
  medioPagoId: 1,
} as const;

test('los duplicados responden 409 con el mensaje de la API', async () => {
  await verificar(
    () => UsuarioModel.create({ ...usuario, email: 'martin.gomez@streamfamily.example' }),
    409,
    'Ya existe un usuario con ese email',
  );
  await verificar(
    () => UsuarioModel.create({ ...usuario, username: 'martin.gomez' }),
    409,
    'Ya existe un usuario con ese username',
  );
  await verificar(
    () => CategoriaModel.create({ nombre: 'MUSICA', descripcion: '' }),
    409,
    'Ya existe una categoría con ese nombre',
  );
  await verificar(
    () => GrupoModel.create({ nombre: 'familia gómez', administradorId: 2 }),
    409,
    'Ya existe un grupo con ese nombre',
  );
  await verificar(
    () => CategoriaModel.create({ id: 1, nombre: 'Otra', descripcion: '' }),
    409,
    'Ya existe un registro con esos datos',
  );
});

test('una referencia inexistente responde 400, y 422 en alertas', async () => {
  const msg = 'Uno de los registros indicados no existe';
  await verificar(() => SuscripcionModel.create({ ...suscripcion, categoriaId: 999 }), 400, msg);
  await verificar(
    () => SuscripcionModel.update({ medioPagoId: 999 }, { where: { id: 1 } }),
    400,
    msg,
  );
  await verificar(
    () =>
      AlertaModel.create({
        suscripcionId: 999,
        usuarioId: 2,
        diasAnticipacion: 3,
        fechaAviso: '2027-01-07',
        canal: 'email',
        estado: 'activa',
      }),
    422,
    msg,
  );
});

test('borrar un registro en uso responde 409', async () => {
  const msg = 'No se puede eliminar: el registro está en uso';
  await verificar(() => CategoriaModel.destroy({ where: { id: 1 } }), 409, msg);
  // La suscripción 1 tiene alertas: no se confunde con el 422 de una referencia inexistente.
  await verificar(async () => (await SuscripcionModel.findByPk(1))?.destroy(), 409, msg);
  assert.equal(await CategoriaModel.count(), 6);
});

test('un valor que la base no admite responde 400', async () => {
  const msg = 'Uno de los valores enviados no es válido';
  await verificar(() => SuscripcionModel.create({ ...suscripcion, costo: 1e12 }), 400, msg);
  await verificar(
    () => SuscripcionModel.create({ ...suscripcion, usuarioId: 99_999_999_999 }),
    400,
    msg,
  );
});

test('un error inesperado de la base no muestra detalles ni registra los valores', async (t) => {
  const registrado = capturarLog(t);
  await verificar(
    () => sequelize.query("SELECT columna_inexistente FROM usuarios WHERE email = 'dato-privado'"),
    500,
    'Error interno del servidor',
  );
  assert.match(registrado(), /columna_inexistente/);
  assert.match(registrado(), /42703/);
  assert.doesNotMatch(registrado(), /dato-privado/);
});

test('si la base no está disponible responde 503', async (t) => {
  const registrado = capturarLog(t);
  const caida = new Sequelize('postgres://usuario:clave-privada@127.0.0.1:1/base', {
    dialect: 'postgres',
    logging: false,
  });
  await verificar(
    () => caida.authenticate(),
    503,
    'La base de datos no está disponible. Intentá de nuevo más tarde.',
  );
  assert.doesNotMatch(registrado(), /clave-privada/);
});

test('los demás errores conservan su comportamiento', async (t) => {
  await verificar(() => Promise.reject(HttpError.notFound('No está')), 404, 'No está');

  capturarLog(t);
  const { status, body } = await responder(() => Promise.reject(new Error('detalle')));
  assert.equal(status, 500);
  // Fuera de producción se sigue mostrando el detalle para depurar.
  assert.equal((body as { msg: string }).msg, 'detalle');
});
