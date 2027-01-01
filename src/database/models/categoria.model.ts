import {
  Model,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
} from 'sequelize';
import { sequelize } from '../connection';
import { id, texto } from './columnas';

export class CategoriaModel extends Model<
  InferAttributes<CategoriaModel>,
  InferCreationAttributes<CategoriaModel>
> {
  declare id: CreationOptional<number>;
  declare nombre: string;
  declare descripcion: string;
}

CategoriaModel.init(
  {
    id: id(),
    nombre: texto(),
    descripcion: texto(),
  },
  { sequelize, tableName: 'categorias' },
);
