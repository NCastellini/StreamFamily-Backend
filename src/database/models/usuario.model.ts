import {
  DataTypes,
  Model,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
  type NonAttribute,
} from 'sequelize';
import type {
  EstadoUsuario,
  MonedaReferencia,
  RolUsuario,
} from '../../modules/usuarios/usuarios.types';
import { sequelize } from '../connection';
import { enumerado, fechaCreacion, id, texto, timestamp } from './columnas';
import type { AlertaModel } from './alerta.model';
import type { GrupoModel } from './grupo.model';
import type { MedioPagoModel } from './medio-pago.model';
import type { SuscripcionModel } from './suscripcion.model';
import type { TokenCuentaModel } from './token-cuenta.model';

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

  /* Solo presentes si se piden con include */
  declare tokens?: NonAttribute<TokenCuentaModel[]>;
  declare grupos?: NonAttribute<GrupoModel[]>;
  declare gruposAdministrados?: NonAttribute<GrupoModel[]>;
  declare mediosPago?: NonAttribute<MedioPagoModel[]>;
  declare suscripciones?: NonAttribute<SuscripcionModel[]>;
  declare alertas?: NonAttribute<AlertaModel[]>;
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
