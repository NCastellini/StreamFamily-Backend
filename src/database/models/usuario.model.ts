import {
  DataTypes,
  Model,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
} from 'sequelize';
import type {
  EstadoUsuario,
  MonedaReferencia,
  RolUsuario,
} from '../../modules/usuarios/usuarios.types';
import { sequelize } from '../connection';
import { enumerado, fechaCreacion, id, texto, timestamp } from './columnas';

/** passwordHash y versionSesion son internos: nunca se devuelven en la API. */
export class UsuarioModel extends Model<
  InferAttributes<UsuarioModel>,
  InferCreationAttributes<UsuarioModel>
> {
  declare id: CreationOptional<number>;
  declare nombre: string;
  declare apellido: string;
  declare email: string;
  declare username: string;
  declare passwordHash: string;
  declare rol: RolUsuario;
  declare estado: EstadoUsuario;
  declare monedaReferencia: CreationOptional<MonedaReferencia>;
  declare versionSesion: CreationOptional<string>;
  declare emailVerificadoEn: CreationOptional<string | null>;
  declare creadoEn: CreationOptional<string>;
}

UsuarioModel.init(
  {
    id: id(),
    nombre: texto(),
    apellido: texto(),
    email: texto(),
    username: texto(),
    passwordHash: texto(),
    rol: enumerado(['admin', 'cliente']),
    estado: enumerado(['activo', 'bloqueado', 'inactivo']),
    monedaReferencia: { ...enumerado(['ARS', 'USD']), defaultValue: 'ARS' },
    versionSesion: { type: DataTypes.UUID, allowNull: false, defaultValue: DataTypes.UUIDV4 },
    emailVerificadoEn: timestamp<UsuarioModel>('emailVerificadoEn', { allowNull: true }),
    creadoEn: fechaCreacion<UsuarioModel>('creadoEn'),
  },
  { sequelize, tableName: 'usuarios' },
);
