import type { Moneda } from '../suscripciones/suscripciones.types';

export interface ResumenDashboard {
  monedaReferencia: Moneda;
  cotizacionUsdArs: number;
  gastoMensual: number;
  gastoAnual: number;
  suscripcionesActivas: number;
}

export interface GastoCategoria {
  categoriaId: number;
  categoria: string;
  moneda: Moneda;
  gastoMensual: number;
  porcentaje: number;
}

export interface Renovacion {
  suscripcionId: number;
  plataforma: string;
  plan: string;
  fechaProximoCobro: string;
  costo: number;
  moneda: Moneda;
  costoConvertido: number;
  diasRestantes: number;
}
