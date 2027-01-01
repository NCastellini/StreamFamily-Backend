import { AlertaModel } from './alerta.model';
import { CategoriaModel } from './categoria.model';
import { GrupoUsuarioModel } from './grupo-usuario.model';
import { GrupoModel } from './grupo.model';
import { MedioPagoModel } from './medio-pago.model';
import { PagoModel } from './pago.model';
import { SuscripcionModel } from './suscripcion.model';
import { TokenCuentaModel } from './token-cuenta.model';
import { UsuarioModel } from './usuario.model';

/*
 * Modelos y asociaciones. Importar siempre desde este archivo: si se importa un modelo
 * suelto, las asociaciones no están definidas y los include fallan.
 *
 * Los modelos llevan el sufijo Model para no confundirse con los tipos de la API (Usuario,
 * Pago, etc.). Las columnas tienen que coincidir con las migraciones, que crean el esquema.
 *
 * UsuarioModel incluye passwordHash y versionSesion: al devolver un usuario, o incluirlo en
 * otra consulta, elegir siempre los campos.
 */

// Cuentas
UsuarioModel.hasMany(TokenCuentaModel, { as: 'tokens', foreignKey: 'usuarioId' });
TokenCuentaModel.belongsTo(UsuarioModel, { as: 'usuario', foreignKey: 'usuarioId' });

// Grupos: un administrador y varios miembros
UsuarioModel.hasMany(GrupoModel, { as: 'gruposAdministrados', foreignKey: 'administradorId' });
GrupoModel.belongsTo(UsuarioModel, { as: 'administrador', foreignKey: 'administradorId' });
GrupoModel.belongsToMany(UsuarioModel, {
  as: 'miembros',
  through: GrupoUsuarioModel,
  foreignKey: 'grupoId',
  otherKey: 'usuarioId',
});
UsuarioModel.belongsToMany(GrupoModel, {
  as: 'grupos',
  through: GrupoUsuarioModel,
  foreignKey: 'usuarioId',
  otherKey: 'grupoId',
});

// Medios de pago: cada uno pertenece a un solo usuario
UsuarioModel.hasMany(MedioPagoModel, { as: 'mediosPago', foreignKey: 'usuarioId' });
MedioPagoModel.belongsTo(UsuarioModel, { as: 'usuario', foreignKey: 'usuarioId' });

// Suscripciones
UsuarioModel.hasMany(SuscripcionModel, { as: 'suscripciones', foreignKey: 'usuarioId' });
SuscripcionModel.belongsTo(UsuarioModel, { as: 'usuario', foreignKey: 'usuarioId' });
GrupoModel.hasMany(SuscripcionModel, { as: 'suscripciones', foreignKey: 'grupoId' });
SuscripcionModel.belongsTo(GrupoModel, { as: 'grupo', foreignKey: 'grupoId' });
CategoriaModel.hasMany(SuscripcionModel, { as: 'suscripciones', foreignKey: 'categoriaId' });
SuscripcionModel.belongsTo(CategoriaModel, { as: 'categoria', foreignKey: 'categoriaId' });
MedioPagoModel.hasMany(SuscripcionModel, { as: 'suscripciones', foreignKey: 'medioPagoId' });
SuscripcionModel.belongsTo(MedioPagoModel, { as: 'medioPago', foreignKey: 'medioPagoId' });

// Pagos
SuscripcionModel.hasMany(PagoModel, { as: 'pagos', foreignKey: 'suscripcionId' });
PagoModel.belongsTo(SuscripcionModel, { as: 'suscripcion', foreignKey: 'suscripcionId' });
MedioPagoModel.hasMany(PagoModel, { as: 'pagos', foreignKey: 'medioPagoId' });
PagoModel.belongsTo(MedioPagoModel, { as: 'medioPago', foreignKey: 'medioPagoId' });

// Alertas
SuscripcionModel.hasMany(AlertaModel, { as: 'alertas', foreignKey: 'suscripcionId' });
AlertaModel.belongsTo(SuscripcionModel, { as: 'suscripcion', foreignKey: 'suscripcionId' });
UsuarioModel.hasMany(AlertaModel, { as: 'alertas', foreignKey: 'usuarioId' });
AlertaModel.belongsTo(UsuarioModel, { as: 'usuario', foreignKey: 'usuarioId' });

export {
  AlertaModel,
  CategoriaModel,
  GrupoModel,
  GrupoUsuarioModel,
  MedioPagoModel,
  PagoModel,
  SuscripcionModel,
  TokenCuentaModel,
  UsuarioModel,
};
