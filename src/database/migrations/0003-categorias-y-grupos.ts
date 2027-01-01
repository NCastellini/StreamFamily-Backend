import { col, fn } from 'sequelize';
import { fechaCreacion, id, referencia, texto } from './columnas';
import type { Migracion } from './migracion.types';

export const categoriasYGrupos: Migracion = {
  async up(queryInterface, transaction) {
    await queryInterface.createTable(
      'categorias',
      { id: id(), nombre: texto(), descripcion: texto() },
      { transaction },
    );
    // Misma regla que la API: "Música" y "musica" son el mismo nombre.
    await queryInterface.addIndex('categorias', {
      name: 'categorias_nombre_unico',
      unique: true,
      fields: [fn('normalizar_texto', col('nombre'))],
      transaction,
    });

    await queryInterface.createTable(
      'grupos',
      {
        id: id(),
        nombre: texto(),
        administradorId: referencia('usuarios'),
        creadoEn: fechaCreacion(),
      },
      { transaction },
    );
    // En grupos la API ignora mayúsculas, pero distingue tildes.
    await queryInterface.addIndex('grupos', {
      name: 'grupos_nombre_unico',
      unique: true,
      fields: [fn('lower', col('nombre'))],
      transaction,
    });
    await queryInterface.addIndex('grupos', ['administradorId'], { transaction });

    await queryInterface.createTable(
      'grupo_usuario',
      {
        grupoId: referencia('grupos', { primaryKey: true, onDelete: 'CASCADE' }),
        usuarioId: referencia('usuarios', { primaryKey: true }),
      },
      { transaction },
    );
    // La clave primaria ya cubre las búsquedas por grupoId.
    await queryInterface.addIndex('grupo_usuario', ['usuarioId'], { transaction });
  },

  async down(queryInterface, transaction) {
    await queryInterface.dropTable('grupo_usuario', { transaction });
    await queryInterface.dropTable('grupos', { transaction });
    await queryInterface.dropTable('categorias', { transaction });
  },
};
