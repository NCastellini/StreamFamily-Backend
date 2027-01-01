import { DataTypes, Sequelize } from 'sequelize';
import { env } from '../config/env';

const { postgres } = DataTypes as unknown as {
  postgres: { DECIMAL: { parse: (valor: string) => unknown } };
};
postgres.DECIMAL.parse = Number;

/** Única instancia del proyecto. No abre conexiones hasta la primera consulta. */
export const sequelize = new Sequelize(env.DATABASE_URL, {
  dialect: 'postgres',
  logging: false,
  define: { timestamps: false, freezeTableName: true },
});
