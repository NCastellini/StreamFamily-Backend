import { soporteTexto } from './0001-soporte-texto';
import { usuarios } from './0002-usuarios';
import { categoriasYGrupos } from './0003-categorias-y-grupos';
import { mediosPagoYSuscripciones } from './0004-medios-pago-y-suscripciones';
import { pagosYAlertas } from './0005-pagos-y-alertas';
import type { Migracion } from './migracion.types';

/*
 * Lista en orden de ejecución. El nombre queda registrado en la base y no lleva extensión,
 * así es el mismo al correr los .ts y los .js compilados.
 * Una migración que ya está en dev no se modifica: para cambiar el esquema se agrega otra.
 */
export const migraciones: readonly (Migracion & { name: string })[] = [
  { name: '0001-soporte-texto', ...soporteTexto },
  { name: '0002-usuarios', ...usuarios },
  { name: '0003-categorias-y-grupos', ...categoriasYGrupos },
  { name: '0004-medios-pago-y-suscripciones', ...mediosPagoYSuscripciones },
  { name: '0005-pagos-y-alertas', ...pagosYAlertas },
];
