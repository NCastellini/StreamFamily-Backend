import type { Migracion } from './migracion.types';

/*
 * Soporte para buscar y ordenar textos igual que el listQuery en memoria.
 *   normalizar_texto → sin mayúsculas ni tildes. Es IMMUTABLE para poder usarla en índices;
 *                      unaccent por sí sola no lo es, por eso se indica el diccionario.
 *   es_natural       → equivale a Intl.Collator('es', { numeric: true, sensitivity: 'base' }).
 */
export const soporteTexto: Migracion = {
  async up({ sequelize }, transaction) {
    await sequelize.query('CREATE EXTENSION IF NOT EXISTS unaccent WITH SCHEMA public', {
      transaction,
    });
    await sequelize.query(
      `CREATE FUNCTION normalizar_texto(valor text) RETURNS text
         LANGUAGE sql IMMUTABLE STRICT PARALLEL SAFE
         RETURN lower(public.unaccent('public.unaccent'::regdictionary, normalize(valor, NFC)))`,
      { transaction },
    );
    await sequelize.query(
      `CREATE COLLATION es_natural
         (provider = icu, locale = 'es-u-kn-true-ks-level1', deterministic = false)`,
      { transaction },
    );
  },

  async down({ sequelize }, transaction) {
    await sequelize.query('DROP COLLATION es_natural', { transaction });
    await sequelize.query('DROP FUNCTION normalizar_texto(text)', { transaction });
    await sequelize.query('DROP EXTENSION unaccent', { transaction });
  },
};
