import {
  Model,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
  type NonAttribute,
} from 'sequelize';
import type { EstadoPago, Moneda } from '../../modules/pagos/pagos.types';
import { sequelize } from '../connection';
import { enumerado, fecha, id, importe, referencia } from './columnas';
import type { MedioPagoModel } from './medio-pago.model';
import type { SuscripcionModel } from './suscripcion.model';

export class PagoModel extends Model<
  InferAttributes<PagoModel>,
  InferCreationAttributes<PagoModel>
> {
  declare id: CreationOptional<number>;
  declare suscripcionId: number;
  declare fecha: string;
  declare monto: number;
  declare moneda: Moneda;
  declare medioPagoId: number;
  declare estado: EstadoPago;

  /* Solo presentes si se piden con include */
  declare suscripcion?: NonAttribute<SuscripcionModel>;
  declare medioPago?: NonAttribute<MedioPagoModel>;
}

PagoModel.init(
  {
    id: id(),
    suscripcionId: referencia(),
    fecha: fecha(),
    monto: importe(),
    moneda: enumerado(['ARS', 'USD']),
    medioPagoId: referencia(),
    estado: enumerado(['pagado', 'pendiente']),
  },
  { sequelize, tableName: 'pagos' },
);
