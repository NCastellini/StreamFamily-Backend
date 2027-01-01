import assert from 'node:assert/strict';
import { test } from 'node:test';
import { sequelize } from '../connection';
import { migrator } from '../migrator';
import { usarBaseDeTests } from '../testing/baseDeTests';
import { migraciones } from './index';

// Comprueba que es la base de tests antes de revertir nada.
usarBaseDeTests();

test('las migraciones se revierten por completo y se pueden volver a aplicar', async () => {
  const nombres = migraciones.map(({ name }) => name);

  const revertidas = await migrator.down({ to: 0 });
  assert.deepEqual(revertidas.map(({ name }) => name).reverse(), nombres);
  assert.deepEqual(await sequelize.getQueryInterface().showAllTables(), ['SequelizeMeta']);

  const aplicadas = await migrator.up();
  assert.deepEqual(
    aplicadas.map(({ name }) => name),
    nombres,
  );
  assert.deepEqual(await migrator.pending(), []);
});
