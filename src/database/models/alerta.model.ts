import {
  DataTypes,
  Model,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
  type NonAttribute,
} from 'sequelize';
import type { CanalAlerta, EstadoAlerta } from '../../modules/alertas/alertas.types';
import { sequelize } from '../connection';
import { enumerado, fecha, fechaCreacion, id, referencia } from './columnas';
import type { SuscripcionModel } from './suscripcion.model';
import type { UsuarioModel } from './usuario.model';

export class AlertaModel extends Model<
  InferAttributes<AlertaModel>,
  InferCreationAttributes<AlertaModel>
> {
  declare id: CreationOptional<number>;
  declare suscripcionId: number;
  declare usuarioId: number;
  declare diasAnticipacion: number;
  declare fechaAviso: string;
  declare canal: CanalAlerta;
  declare estado: EstadoAlerta;
  declare creadaEn: CreationOptional<string>;

  /* Solo presentes si se piden con include */
  declare suscripcion?: NonAttribute<SuscripcionModel>;
  declare usuario?: NonAttribute<UsuarioModel>;
}

AlertaModel.init(
  {
    id: id(),
    suscripcionId: referencia(),
    usuarioId: referencia(),
    diasAnticipacion: { type: DataTypes.INTEGER, allowNull: false },
    fechaAviso: fecha(),
    canal: enumerado(['email']),
    estado: enumerado(['activa', 'descartada']),
    creadaEn: fechaCreacion<AlertaModel>('creadaEn'),
  },
  { sequelize, tableName: 'alertas' },
);
