import { DataTypes, literal, type ModelAttributeColumnOptions } from 'sequelize';

/* Columnas que se repiten entre las tablas. Cada llamada devuelve un objeto nuevo. */

export const id = (): ModelAttributeColumnOptions => ({
  type: DataTypes.INTEGER,
  primaryKey: true,
  autoIncrement: true,
});

/** varchar sin límite, como en el DER: los máximos los valida cada módulo. */
export const texto = (): ModelAttributeColumnOptions => ({ type: 'VARCHAR', allowNull: false });

export const importe = (): ModelAttributeColumnOptions => ({
  type: DataTypes.DECIMAL(12, 2),
  allowNull: false,
});

export const fecha = (): ModelAttributeColumnOptions => ({
  type: DataTypes.DATEONLY,
  allowNull: false,
});

export const fechaCreacion = (): ModelAttributeColumnOptions => ({
  type: DataTypes.DATE,
  allowNull: false,
  defaultValue: literal('now()'),
});

/** Tipo enum de PostgreSQL ya creado con crearEnum. */
export const enumerado = (tipo: string): ModelAttributeColumnOptions => ({
  type: tipo,
  allowNull: false,
});

/**
 * Clave foránea. Sin onDelete, PostgreSQL usa NO ACTION: no deja borrar un registro en uso.
 */
export const referencia = (
  tabla: string,
  opciones: Pick<ModelAttributeColumnOptions, 'allowNull' | 'onDelete' | 'primaryKey'> = {},
): ModelAttributeColumnOptions => ({
  type: DataTypes.INTEGER,
  allowNull: false,
  references: { model: tabla, key: 'id' },
  ...opciones,
});
