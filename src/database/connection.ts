import { Sequelize } from 'sequelize';
import { env } from '../config/env';

/** Única instancia del proyecto. No abre conexiones hasta la primera consulta. */
export const sequelize = new Sequelize(env.DATABASE_URL, {
  dialect: 'postgres',
  logging: false,
  define: { timestamps: false, freezeTableName: true },
});
