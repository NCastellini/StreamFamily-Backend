import { DataTypes, type Model, type ModelAttributeColumnOptions } from 'sequelize';

/* Columnas que se repiten entre los modelos. Cada llamada devuelve un objeto nuevo. */

export const id = () =>
  ({ type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true }) as const;

export const texto = () => ({ type: DataTypes.STRING, allowNull: false }) as const;

export const referencia = () => ({ type: DataTypes.INTEGER, allowNull: false }) as const;

/** Sale como número: la conversión está en connection.ts. */
export const importe = () => ({ type: DataTypes.DECIMAL(12, 2), allowNull: false }) as const;

/** Fecha sin hora: entra y sale como 'YYYY-MM-DD'. */
export const fecha = () => ({ type: DataTypes.DATEONLY, allowNull: false }) as const;

export const enumerado = (valores: readonly string[]) =>
  ({ type: DataTypes.ENUM(...valores), allowNull: false }) as const;

/**
 * Fecha con hora. Sale como texto ISO, igual que en la API.
 * Con raw: true Sequelize no aplica los getters y devuelve un Date.
 */
export function timestamp<M extends Model>(
  nombre: string,
  opciones: Pick<ModelAttributeColumnOptions<M>, 'allowNull' | 'defaultValue'> = {},
): ModelAttributeColumnOptions<M> {
  return {
    type: DataTypes.DATE,
    allowNull: false,
    ...opciones,
    get(this: M): unknown {
      const valor: unknown = this.getDataValue(nombre as never);
      return valor instanceof Date ? valor.toISOString() : valor;
    },
  };
}

export const fechaCreacion = <M extends Model>(nombre: string): ModelAttributeColumnOptions<M> =>
  timestamp<M>(nombre, { defaultValue: DataTypes.NOW });
