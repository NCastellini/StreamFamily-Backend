import {
  Model,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
  type NonAttribute,
} from 'sequelize';
import type {
  EstadoSuscripcion,
  Frecuencia,
  Moneda,
} from '../../modules/suscripciones/suscripciones.types';
import { sequelize } from '../connection';
import { enumerado, fecha, fechaCreacion, id, importe, referencia, texto } from './columnas';
import type { AlertaModel } from './alerta.model';
import type { CategoriaModel } from './categoria.model';
import type { GrupoModel } from './grupo.model';
import type { MedioPagoModel } from './medio-pago.model';
import type { PagoModel } from './pago.model';
import type { UsuarioModel } from './usuario.model';

export class SuscripcionModel extends Model<
  InferAttributes<SuscripcionModel>,
  InferCreationAttributes<SuscripcionModel>
> {
  declare id: CreationOptional<number>;
  declare plataforma: string;
  declare plan: string;
  declare costo: number;
  declare moneda: Moneda;
  declare frecuencia: Frecuencia;
  declare fechaCobro: string;
  declare medioPagoId: number;
  declare categoriaId: number;
  declare grupoId: CreationOptional<number | null>;
  declare usuarioId: number;
  declare estado: EstadoSuscripcion;
  declare creadaEn: CreationOptional<string>;

  /* Solo presentes si se piden con include */
  declare usuario?: NonAttribute<UsuarioModel>;
  declare grupo?: NonAttribute<GrupoModel | null>;
  declare categoria?: NonAttribute<CategoriaModel>;
  declare medioPago?: NonAttribute<MedioPagoModel>;
  declare pagos?: NonAttribute<PagoModel[]>;
  declare alertas?: NonAttribute<AlertaModel[]>;
}

SuscripcionModel.init(
  {
    id: id(),
    plataforma: texto(),
    plan: texto(),
    costo: importe(),
    moneda: enumerado(['ARS', 'USD']),
    frecuencia: enumerado(['mensual', 'trimestral', 'anual']),
    fechaCobro: fecha(),
    medioPagoId: referencia(),
    categoriaId: referencia(),
    grupoId: { ...referencia(), allowNull: true },
    usuarioId: referencia(),
    estado: enumerado(['activa', 'pausada', 'cancelada']),
    creadaEn: fechaCreacion<SuscripcionModel>('creadaEn'),
  },
  { sequelize, tableName: 'suscripciones' },
);
