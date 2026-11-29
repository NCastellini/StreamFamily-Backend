import type { Suscripcion } from '../suscripciones/suscripciones.types';
import * as suscripciones from '../suscripciones/suscripciones.service';
import * as categorias from '../categorias/categorias.service';
import type { GastoCategoria, Renovacion, ResumenDashboard } from './dashboard.types';
import { esDueno } from '../suscripciones/suscripciones.service';
import * as usuarios from '../usuarios/usuarios.service';
import type { Moneda } from '../suscripciones/suscripciones.types';

type Actor = NonNullable<Express.Request['user']>;

const COTIZACION_USD_ARS = 1200; // mockeada
const MESES_POR_COBRO: Record<Suscripcion['frecuencia'], number> = {
  mensual: 1,
  trimestral: 3,
  anual: 12,
};

function monedaDe(actor: Actor): Moneda {
  return usuarios.getById(actor.id).monedaReferencia ?? 'ARS';
}

const desdeArs = (montoArs: number, moneda: Moneda): number =>
  moneda === 'ARS' ? montoArs / COTIZACION_USD_ARS : montoArs;

const aArs = (monto: number, moneda: Suscripcion['moneda']) =>
  moneda === 'USD' ? monto * COTIZACION_USD_ARS : monto;

// Normaliza cada suscripción activa a gasto mensual en ARS
const mensualEnArs = (s: Pick<Suscripcion, 'costo' | 'moneda' | 'frecuencia'>): number =>
  aArs(s.costo, s.moneda) / MESES_POR_COBRO[s.frecuencia];

const redondear = (n: number) => Math.round(n * 100) / 100;

function activas(actor: Actor): Suscripcion[] {
  return suscripciones
    .getAll()
    .filter((s) => s.estado === 'activa' && (actor.role === 'admin' || esDueno(actor, s)));
}

export function resumen(actor: Actor): ResumenDashboard {
  const moneda = monedaDe(actor);
  const subs = activas(actor);
  const mensualArs = subs.reduce((acc, s) => acc + mensualEnArs(s), 0);
  return {
    monedaReferencia: moneda,
    cotizacionUsdArs: COTIZACION_USD_ARS,
    gastoMensual: redondear(desdeArs(mensualArs, moneda)),
    gastoAnual: redondear(desdeArs(mensualArs * 12, moneda)),
    suscripcionesActivas: subs.length,
  };
}

export function porCategoria(actor: Actor): GastoCategoria[] {
  const moneda = monedaDe(actor);
  const subs = activas(actor);
  const totalArs = subs.reduce((acc, s) => acc + mensualEnArs(s), 0);
  const acumulado = new Map<number, number>();
  subs.forEach((s) =>
    acumulado.set(s.categoriaId, (acumulado.get(s.categoriaId) ?? 0) + mensualEnArs(s)),
  );

  return [...acumulado.entries()]
    .map(([categoriaId, gastoArs]) => ({
      categoriaId,
      categoria: categorias.getById(categoriaId).nombre,
      moneda,
      gastoMensual: redondear(desdeArs(gastoArs, moneda)),
      porcentaje: totalArs ? redondear((gastoArs / totalArs) * 100) : 0, // sobre ARS sin redondear
    }))
    .sort((a, b) => b.gastoMensual - a.gastoMensual);
}

export function renovaciones(actor: Actor, dias = 30): Renovacion[] {
  const hoy = new Date();
  hoy.setHours(0, 0, 0, 0);
  const MS_DIA = 86_400_000;

  return activas(actor)
    .map((s) => ({
      suscripcionId: s.id,
      plataforma: s.plataforma,
      plan: s.plan,
      fechaProximoCobro: s.fechaCobro,
      costo: s.costo,
      moneda: s.moneda,
      costoConvertido: redondear(desdeArs(aArs(s.costo, s.moneda), monedaDe(actor))),
      diasRestantes: Math.ceil((new Date(s.fechaCobro).getTime() - hoy.getTime()) / MS_DIA),
    }))
    .filter((r) => r.diasRestantes >= 0 && r.diasRestantes <= dias)
    .sort((a, b) => a.diasRestantes - b.diasRestantes);
}
