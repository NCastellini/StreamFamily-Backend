import type { QueryInterface, Transaction } from 'sequelize';

/** Los nombres y valores son constantes de las migraciones: nunca reciben datos del usuario. */
export async function crearEnum(
  queryInterface: QueryInterface,
  transaction: Transaction,
  nombre: string,
  valores: readonly string[],
): Promise<void> {
  const lista = valores.map((valor) => `'${valor}'`).join(', ');
  await queryInterface.sequelize.query(`CREATE TYPE ${nombre} AS ENUM (${lista})`, {
    transaction,
  });
}

export async function borrarEnums(
  queryInterface: QueryInterface,
  transaction: Transaction,
  nombres: readonly string[],
): Promise<void> {
  await queryInterface.sequelize.query(`DROP TYPE ${nombres.join(', ')}`, { transaction });
}
