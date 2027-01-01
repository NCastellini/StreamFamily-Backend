import {
  Model,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
  type NonAttribute,
} from 'sequelize';
import { sequelize } from '../connection';
import { enumerado, fechaCreacion, id, referencia, texto, timestamp } from './columnas';
import type { UsuarioModel } from './usuario.model';

export type TipoTokenCuenta = 'verificacion' | 'recuperacion';

/** Links de un solo uso. Se guarda el hash del token, nunca el original. */
export class TokenCuentaModel extends Model<
  InferAttributes<TokenCuentaModel>,
  InferCreationAttributes<TokenCuentaModel>
> {
  declare id: CreationOptional<number>;
  declare usuarioId: number;
  declare tipo: TipoTokenCuenta;
  declare tokenHash: string;
  declare venceEn: string;
  declare usadoEn: CreationOptional<string | null>;
  declare creadoEn: CreationOptional<string>;

  /* Solo presentes si se piden con include */
  declare usuario?: NonAttribute<UsuarioModel>;
}

TokenCuentaModel.init(
  {
    id: id(),
    usuarioId: referencia(),
    tipo: enumerado(['verificacion', 'recuperacion']),
    tokenHash: texto(),
    venceEn: timestamp<TokenCuentaModel>('venceEn'),
    usadoEn: timestamp<TokenCuentaModel>('usadoEn', { allowNull: true }),
    creadoEn: fechaCreacion<TokenCuentaModel>('creadoEn'),
  },
  { sequelize, tableName: 'tokens_cuenta' },
);
