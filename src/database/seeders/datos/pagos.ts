import type { Pago } from '../../../modules/pagos/pagos.types';
import { suscripciones } from './suscripciones';

const CANTIDAD = 48;
const montos = [4500, 8900, 12000, 15, 9.99, 2300, 6700, 18, 3400, 21000];

/** Cada pago usa el mismo medio que su suscripción. */
export const pagos: readonly Pago[] = Array.from({ length: CANTIDAD }, (_, i) => {
  const suscripcion = suscripciones[i % suscripciones.length];
  const monto = montos[i % montos.length];
  const mes = String((i % 12) + 1).padStart(2, '0');
  const dia = String((i % 27) + 1).padStart(2, '0');
  return {
    id: i + 1,
    suscripcionId: suscripcion.id,
    fecha: `2026-${mes}-${dia}`,
    monto,
    moneda: monto < 30 ? 'USD' : 'ARS',
    medioPagoId: suscripcion.medioPagoId,
    estado: i % 7 === 0 ? 'pendiente' : 'pagado',
  };
});
