import type { Model, ModelStatic, Transaction } from 'sequelize';
import { sequelize } from '../connection';
import {
  AlertaModel,
  CategoriaModel,
  GrupoModel,
  GrupoUsuarioModel,
  MedioPagoModel,
  PagoModel,
  SuscripcionModel,
  TokenCuentaModel,
  UsuarioModel,
} from '../models';
import { alertas } from './datos/alertas';
import { categorias } from './datos/categorias';
import { grupos } from './datos/grupos';
import { mediosPago } from './datos/medios-pago';
import { pagos } from './datos/pagos';
import { suscripciones } from './datos/suscripciones';
import { usuarios } from './datos/usuarios';

const MODELOS_CON_ID: readonly ModelStatic<Model>[] = [
  UsuarioModel,
  TokenCuentaModel,
  CategoriaModel,
  GrupoModel,
  MedioPagoModel,
  SuscripcionModel,
  PagoModel,
  AlertaModel,
];

async function hayDatos(transaction: Transaction): Promise<boolean> {
  for (const modelo of MODELOS_CON_ID) {
    if ((await modelo.count({ transaction })) > 0) return true;
  }
  return false;
}

/**
 * Los datos se cargan con su ID, y eso no avanza las secuencias de PostgreSQL:
 * sin este ajuste, el primer registro nuevo repetiría el ID 1.
 */
async function ajustarSecuencias(transaction: Transaction): Promise<void> {
  for (const modelo of MODELOS_CON_ID) {
    const tabla = String(modelo.getTableName());
    // En una tabla vacía max(id) es NULL y setval no cambia nada.
    await sequelize.query(
      `SELECT setval(pg_get_serial_sequence('"${tabla}"', 'id'), max(id)) FROM "${tabla}"`,
      { transaction },
    );
  }
}

/**
 * Carga los datos iniciales, todos o ninguno.
 * Si la base ya tiene datos no modifica nada y devuelve false.
 */
export async function cargarDatosIniciales(): Promise<boolean> {
  return sequelize.transaction(async (transaction) => {
    if (await hayDatos(transaction)) return false;

    // El orden respeta las claves foráneas.
    await UsuarioModel.bulkCreate([...usuarios], { transaction });
    await CategoriaModel.bulkCreate([...categorias], { transaction });
    await GrupoModel.bulkCreate(
      grupos.map(({ miembros: _miembros, ...grupo }) => grupo),
      { transaction },
    );
    await GrupoUsuarioModel.bulkCreate(
      grupos.flatMap(({ id, miembros }) =>
        miembros.map((usuarioId) => ({ grupoId: id, usuarioId })),
      ),
      { transaction },
    );
    await MedioPagoModel.bulkCreate([...mediosPago], { transaction });
    await SuscripcionModel.bulkCreate([...suscripciones], { transaction });
    await PagoModel.bulkCreate([...pagos], { transaction });
    await AlertaModel.bulkCreate([...alertas], { transaction });

    await ajustarSecuencias(transaction);
    return true;
  });
}
