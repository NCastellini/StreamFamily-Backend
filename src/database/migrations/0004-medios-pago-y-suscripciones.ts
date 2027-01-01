import { DataTypes } from 'sequelize';
import { enumerado, fecha, fechaCreacion, id, importe, referencia, texto } from './columnas';
import { borrarEnums, crearEnum } from './enums';
import type { Migracion } from './migracion.types';

export const mediosPagoYSuscripciones: Migracion = {
  async up(queryInterface, transaction) {
    await crearEnum(queryInterface, transaction, 'tipo_medio_pago', [
      'tarjeta_credito',
      'tarjeta_debito',
      'billetera',
      'transferencia',
    ]);
    await crearEnum(queryInterface, transaction, 'frecuencia_suscripcion', [
      'mensual',
      'trimestral',
      'anual',
    ]);
    await crearEnum(queryInterface, transaction, 'estado_suscripcion', [
      'activa',
      'pausada',
      'cancelada',
    ]);

    await queryInterface.createTable(
      'medios_pago',
      {
        id: id(),
        usuarioId: referencia('usuarios'),
        nombre: texto(),
        tipo: enumerado('tipo_medio_pago'),
        // Referencia opcional: nunca se guarda el número completo.
        ultimosDigitos: { type: DataTypes.STRING(4), allowNull: true },
      },
      { transaction },
    );
    await queryInterface.addIndex('medios_pago', ['usuarioId'], { transaction });

    await queryInterface.createTable(
      'suscripciones',
      {
        id: id(),
        plataforma: texto(),
        plan: texto(),
        costo: importe(),
        moneda: enumerado('moneda'),
        frecuencia: enumerado('frecuencia_suscripcion'),
        fechaCobro: fecha(),
        estado: enumerado('estado_suscripcion'),
        usuarioId: referencia('usuarios'),
        // NULL = suscripción individual.
        grupoId: referencia('grupos', { allowNull: true }),
        categoriaId: referencia('categorias'),
        medioPagoId: referencia('medios_pago'),
        creadaEn: fechaCreacion(),
      },
      { transaction },
    );
    for (const columna of ['usuarioId', 'grupoId', 'categoriaId', 'medioPagoId']) {
      await queryInterface.addIndex('suscripciones', [columna], { transaction });
    }
  },

  async down(queryInterface, transaction) {
    await queryInterface.dropTable('suscripciones', { transaction });
    await queryInterface.dropTable('medios_pago', { transaction });
    await borrarEnums(queryInterface, transaction, [
      'estado_suscripcion',
      'frecuencia_suscripcion',
      'tipo_medio_pago',
    ]);
  },
};
