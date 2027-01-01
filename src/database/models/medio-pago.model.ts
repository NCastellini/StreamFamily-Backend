import {
  DataTypes,
  Model,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
  type NonAttribute,
} from 'sequelize';
import type { TipoMedioPago } from '../../modules/medios-pago/medios-pago.types';
import { sequelize } from '../connection';
import { enumerado, id, referencia, texto } from './columnas';
import type { PagoModel } from './pago.model';
import type { SuscripcionModel } from './suscripcion.model';
import type { UsuarioModel } from './usuario.model';

export class MedioPagoModel extends Model<
  InferAttributes<MedioPagoModel>,
  InferCreationAttributes<MedioPagoModel>
> {
  declare id: CreationOptional<number>;
  declare usuarioId: number;
  declare nombre: string;
  declare tipo: TipoMedioPago;
  declare ultimosDigitos: CreationOptional<string | null>;

  /* Solo presentes si se piden con include */
  declare usuario?: NonAttribute<UsuarioModel>;
  declare suscripciones?: NonAttribute<SuscripcionModel[]>;
  declare pagos?: NonAttribute<PagoModel[]>;
}

MedioPagoModel.init(
  {
    id: id(),
    usuarioId: referencia(),
    nombre: texto(),
    tipo: enumerado(['tarjeta_credito', 'tarjeta_debito', 'billetera', 'transferencia']),
    ultimosDigitos: { type: DataTypes.STRING(4), allowNull: true },
  },
  { sequelize, tableName: 'medios_pago' },
);
