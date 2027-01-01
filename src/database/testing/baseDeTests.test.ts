import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { test } from 'node:test';
import { promisify } from 'node:util';
import { env } from '../../config/env';
import { UsuarioModel } from '../models';
import { exigirBaseDeTests, reiniciarBaseDeTests, usarBaseDeTests } from './baseDeTests';

const ejecutar = promisify(execFile);

usarBaseDeTests();

test('acepta solo NODE_ENV=test con una base terminada en _test', () => {
  assert.doesNotThrow(() => exigirBaseDeTests('test', 'streamfamily_test'));
  for (const nodeEnv of ['development', 'production', '']) {
    assert.throws(() => exigirBaseDeTests(nodeEnv, 'streamfamily_test'), /Reinicio cancelado/);
  }
  for (const base of ['streamfamily', 'streamfamily_test_copia', 'test', '']) {
    assert.throws(() => exigirBaseDeTests('test', base), /Reinicio cancelado/);
  }
});

test('el reinicio real se niega a correr sobre otra base o en otro entorno', async () => {
  // Se usa "postgres", que no tiene tablas del proyecto: si la protección fallara, no se pierde nada.
  const otraBase = new URL(env.DATABASE_URL);
  otraBase.pathname = '/postgres';
  const script = `
    const { reiniciarBaseDeTests } = require('./src/database/testing/baseDeTests');
    reiniciarBaseDeTests().then(
      () => { console.log('REINICIADA'); process.exit(0); },
      (error) => { console.log(error.message); process.exit(0); },
    );`;
  const correr = async (variables: Record<string, string>): Promise<string> => {
    const { stdout } = await ejecutar(process.execPath, ['--import', 'tsx', '-e', script], {
      env: { ...process.env, ...variables },
    });
    return stdout;
  };

  const [porNombre, porEntorno] = await Promise.all([
    correr({ NODE_ENV: 'test', DATABASE_URL_TEST: otraBase.href }),
    correr({ NODE_ENV: 'development', DATABASE_URL: otraBase.href }),
  ]);
  assert.match(porNombre, /Reinicio cancelado: el nombre de la base "postgres"/);
  assert.match(porEntorno, /Reinicio cancelado: NODE_ENV es "development"/);
});

test('el reinicio descarta los cambios y restaura los datos iniciales', async () => {
  await UsuarioModel.update({ nombre: 'Cambiado' }, { where: { id: 1 } });
  await UsuarioModel.create({
    nombre: 'Nuevo',
    apellido: 'Usuario',
    email: 'nuevo@streamfamily.example',
    username: 'nuevo',
    passwordHash: 'hash',
    rol: 'cliente',
    estado: 'activo',
  });

  await reiniciarBaseDeTests();

  assert.equal(await UsuarioModel.count(), 15);
  assert.equal((await UsuarioModel.findByPk(1))?.nombre, 'Lucía');
});
