import {
  Model,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
  type NonAttribute,
} from 'sequelize';
import { sequelize } from '../connection';
import { fechaCreacion, id, referencia, texto } from './columnas';
import type { SuscripcionModel } from './suscripcion.model';
import type { UsuarioModel } from './usuario.model';

export class GrupoModel extends Model<
  InferAttributes<GrupoModel>,
  InferCreationAttributes<GrupoModel>
> {
  declare id: CreationOptional<number>;
  declare nombre: string;
  declare administradorId: number;
  declare creadoEn: CreationOptional<string>;

  /* Solo presentes si se piden con include */
  declare administrador?: NonAttribute<UsuarioModel>;
  declare miembros?: NonAttribute<UsuarioModel[]>;
  declare suscripciones?: NonAttribute<SuscripcionModel[]>;
}

GrupoModel.init(
  {
    id: id(),
    nombre: texto(),
    administradorId: referencia(),
    creadoEn: fechaCreacion<GrupoModel>('creadoEn'),
  },
  { sequelize, tableName: 'grupos' },
);
