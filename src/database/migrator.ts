import { SequelizeStorage, Umzug } from 'umzug';
import { sequelize } from './connection';
import { migraciones } from './migrations';

/** Las migraciones aplicadas quedan registradas en la tabla SequelizeMeta. */
export const migrator = new Umzug({
  migrations: migraciones.map(({ name, up, down }) => ({
    name,
    up: () => sequelize.transaction((t) => up(sequelize.getQueryInterface(), t)),
    down: () => sequelize.transaction((t) => down(sequelize.getQueryInterface(), t)),
  })),
  storage: new SequelizeStorage({ sequelize }),
  logger: undefined,
});
