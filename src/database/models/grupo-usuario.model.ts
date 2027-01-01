import { Model, type InferAttributes, type InferCreationAttributes } from 'sequelize';
import { sequelize } from '../connection';
import { referencia } from './columnas';

/** Miembros de cada grupo. */
export class GrupoUsuarioModel extends Model<
  InferAttributes<GrupoUsuarioModel>,
  InferCreationAttributes<GrupoUsuarioModel>
> {
  declare grupoId: number;
  declare usuarioId: number;
}

GrupoUsuarioModel.init(
  {
    grupoId: { ...referencia(), primaryKey: true },
    usuarioId: { ...referencia(), primaryKey: true },
  },
  { sequelize, tableName: 'grupo_usuario' },
);
