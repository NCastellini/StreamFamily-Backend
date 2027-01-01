import { DataTypes, literal } from 'sequelize';
import { enumerado, fechaCreacion, id, referencia, texto } from './columnas';
import { borrarEnums, crearEnum } from './enums';
import type { Migracion } from './migracion.types';

export const usuarios: Migracion = {
  async up(queryInterface, transaction) {
    await crearEnum(queryInterface, transaction, 'rol_usuario', ['admin', 'cliente']);
    await crearEnum(queryInterface, transaction, 'estado_usuario', [
      'activo',
      'bloqueado',
      'inactivo',
    ]);
    await crearEnum(queryInterface, transaction, 'moneda', ['ARS', 'USD']);
    await crearEnum(queryInterface, transaction, 'tipo_token_cuenta', [
      'verificacion',
      'recuperacion',
    ]);

    await queryInterface.createTable(
      'usuarios',
      {
        id: id(),
        nombre: texto(),
        apellido: texto(),
        email: { ...texto(), unique: true },
        username: { ...texto(), unique: true },
        passwordHash: texto(),
        rol: enumerado('rol_usuario'),
        estado: enumerado('estado_usuario'),
        monedaReferencia: { ...enumerado('moneda'), defaultValue: 'ARS' },
        // Cambia para invalidar los JWT ya emitidos.
        versionSesion: {
          type: DataTypes.UUID,
          allowNull: false,
          defaultValue: literal('gen_random_uuid()'),
        },
        // NULL = email sin verificar.
        emailVerificadoEn: { type: DataTypes.DATE, allowNull: true },
        creadoEn: fechaCreacion(),
      },
      { transaction },
    );

    await queryInterface.createTable(
      'tokens_cuenta',
      {
        id: id(),
        usuarioId: referencia('usuarios', { onDelete: 'CASCADE' }),
        tipo: enumerado('tipo_token_cuenta'),
        // Solo el hash: el token original viaja en el link y no se guarda.
        tokenHash: { ...texto(), unique: true },
        venceEn: { type: DataTypes.DATE, allowNull: false },
        // NULL = todavía no se usó.
        usadoEn: { type: DataTypes.DATE, allowNull: true },
        creadoEn: fechaCreacion(),
      },
      { transaction },
    );
    await queryInterface.addIndex('tokens_cuenta', ['usuarioId'], { transaction });
  },

  async down(queryInterface, transaction) {
    await queryInterface.dropTable('tokens_cuenta', { transaction });
    await queryInterface.dropTable('usuarios', { transaction });
    await borrarEnums(queryInterface, transaction, [
      'tipo_token_cuenta',
      'moneda',
      'estado_usuario',
      'rol_usuario',
    ]);
  },
};
