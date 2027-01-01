import {
  Model,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
  type NonAttribute,
} from 'sequelize';
import { sequelize } from '../connection';
import { id, texto } from './columnas';
import type { SuscripcionModel } from './suscripcion.model';

export class CategoriaModel extends Model<
  InferAttributes<CategoriaModel>,
  InferCreationAttributes<CategoriaModel>
> {
  declare id: CreationOptional<number>;
  declare nombre: string;
  declare descripcion: string;

  /* Solo presentes si se piden con include */
  declare suscripciones?: NonAttribute<SuscripcionModel[]>;
}

CategoriaModel.init(
  {
    id: id(),
    nombre: texto(),
    descripcion: texto(),
  },
  { sequelize, tableName: 'categorias' },
);
