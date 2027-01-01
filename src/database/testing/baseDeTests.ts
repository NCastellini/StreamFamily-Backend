import { after, before } from 'node:test';
import { QueryTypes } from 'sequelize';
import { env } from '../../config/env';
import { sequelize } from '../connection';
import { migrator } from '../migrator';
import * as modelos from '../models';
import { cargarDatosIniciales } from '../seeders';

/** Lanza un error si no se trata, sin dudas, de la base de tests. */
export function exigirBaseDeTests(nodeEnv: string, base: string): void {
  if (nodeEnv !== 'test') {
    throw new Error(`Reinicio cancelado: NODE_ENV es "${nodeEnv}". Correr los tests con npm test.`);
  }
  if (!base.endsWith('_test')) {
    throw new Error(`Reinicio cancelado: el nombre de la base "${base}" no termina en _test.`);
  }
}

/** Borra todos los datos y vuelve a cargar los iniciales. Solo corre sobre la base de tests. */
export async function reiniciarBaseDeTests(): Promise<void> {
  // Se le pregunta a PostgreSQL en qué base está, en lugar de confiar en la URL.
  const [{ base }] = await sequelize.query<{ base: string }>('SELECT current_database() AS base', {
    type: QueryTypes.SELECT,
  });
  exigirBaseDeTests(env.NODE_ENV, base);

  await migrator.up();
  const tablas = Object.values(modelos).map((modelo) => `"${String(modelo.getTableName())}"`);
  await sequelize.query(`TRUNCATE ${tablas.join(', ')} RESTART IDENTITY`);
  await cargarDatosIniciales();
}

/**
 * Para los archivos de test que usan la base: la reinicia antes del primer test
 * y cierra la conexión al terminar. Llamarla una vez, fuera de los tests.
 */
export function usarBaseDeTests(): void {
  before(reiniciarBaseDeTests);
  after(() => sequelize.close());
}
