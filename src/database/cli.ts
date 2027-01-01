import { ConnectionError } from 'sequelize';
import { sequelize } from './connection';
import { migrator } from './migrator';
import { cargarDatosIniciales } from './seeders';

/*
 * Comandos de la base de datos. Se usan con los scripts db:* de package.json.
 *   migrate          aplica las migraciones pendientes
 *   undo             revierte la última migración
 *   undo --todas     revierte todas
 *   seed             carga los datos iniciales, solo si la base está vacía
 */

function informar(accion: string, migraciones: readonly { name: string }[], vacio: string): void {
  if (migraciones.length === 0) console.log(`[db] ${vacio}`);
  for (const { name } of migraciones) console.log(`[db] ${accion}: ${name}`);
}

async function ejecutar([comando, ...opciones]: string[]): Promise<void> {
  const desconocida = opciones.find((opcion) => comando !== 'undo' || opcion !== '--todas');
  if (desconocida !== undefined) throw new Error(`Opción desconocida: ${desconocida}`);

  switch (comando) {
    case 'migrate':
      informar('Aplicada', await migrator.up(), 'No hay migraciones pendientes.');
      return;
    case 'undo':
      informar(
        'Revertida',
        await migrator.down(opciones.includes('--todas') ? { to: 0 } : undefined),
        'No hay migraciones para revertir.',
      );
      return;
    case 'seed':
      if ((await migrator.pending()).length > 0) {
        throw new Error('Hay migraciones pendientes: ejecutar antes db:migrate.');
      }
      console.log(
        (await cargarDatosIniciales())
          ? '[db] Datos iniciales cargados.'
          : '[db] La base ya tiene datos: no se modificó nada.',
      );
      return;
    default:
      throw new Error('Comando inválido. Usar: migrate | undo [--todas] | seed');
  }
}

/** Umzug envuelve los errores de cada migración: se busca si el origen fue la conexión. */
function esErrorDeConexion(error: unknown): boolean {
  if (error instanceof ConnectionError) return true;
  return error instanceof Error && error.cause !== undefined && esErrorDeConexion(error.cause);
}

async function main(): Promise<void> {
  try {
    await ejecutar(process.argv.slice(2));
  } catch (error) {
    if (esErrorDeConexion(error)) {
      console.error(
        '[db] No se pudo conectar a la base. Revisar que PostgreSQL esté levantado y la URL en .env.',
      );
    }
    // Si no hay nadie escuchando, el error de conexión llega sin mensaje.
    const mensaje = error instanceof Error ? error.message : String(error);
    if (mensaje) console.error(`[db] ${mensaje}`);
    process.exitCode = 1;
  } finally {
    await sequelize.close();
  }
}

void main();
