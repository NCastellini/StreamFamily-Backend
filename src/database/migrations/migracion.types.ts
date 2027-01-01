import type { QueryInterface, Transaction } from 'sequelize';

/** Cada paso corre en una transacción: si falla, no queda aplicado a medias. */
type Paso = (queryInterface: QueryInterface, transaction: Transaction) => Promise<void>;

export interface Migracion {
  up: Paso;
  down: Paso;
}
