import { DataTypes } from 'sequelize';
import { enumerado, fecha, fechaCreacion, id, importe, referencia } from './columnas';
import { borrarEnums, crearEnum } from './enums';
import type { Migracion } from './migracion.types';

export const pagosYAlertas: Migracion = {
  async up(queryInterface, transaction) {
    await crearEnum(queryInterface, transaction, 'estado_pago', ['pagado', 'pendiente']);
    await crearEnum(queryInterface, transaction, 'estado_alerta', ['activa', 'descartada']);
    await crearEnum(queryInterface, transaction, 'canal_alerta', ['email']);

    await queryInterface.createTable(
      'pagos',
      {
        id: id(),
        suscripcionId: referencia('suscripciones'),
        fecha: fecha(),
        monto: importe(),
        moneda: enumerado('moneda'),
        medioPagoId: referencia('medios_pago'),
        estado: enumerado('estado_pago'),
      },
      { transaction },
    );
    for (const columna of ['suscripcionId', 'medioPagoId']) {
      await queryInterface.addIndex('pagos', [columna], { transaction });
    }

    await queryInterface.createTable(
      'alertas',
      {
        id: id(),
        suscripcionId: referencia('suscripciones'),
        usuarioId: referencia('usuarios'),
        diasAnticipacion: { type: DataTypes.INTEGER, allowNull: false },
        fechaAviso: fecha(),
        canal: enumerado('canal_alerta'),
        estado: enumerado('estado_alerta'),
        creadaEn: fechaCreacion(),
      },
      { transaction },
    );
    for (const columna of ['suscripcionId', 'usuarioId']) {
      await queryInterface.addIndex('alertas', [columna], { transaction });
    }
  },

  async down(queryInterface, transaction) {
    await queryInterface.dropTable('alertas', { transaction });
    await queryInterface.dropTable('pagos', { transaction });
    await borrarEnums(queryInterface, transaction, [
      'canal_alerta',
      'estado_alerta',
      'estado_pago',
    ]);
  },
};
