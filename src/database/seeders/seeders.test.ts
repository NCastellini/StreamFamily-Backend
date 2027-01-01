import assert from 'node:assert/strict';
import { test } from 'node:test';
import bcrypt from 'bcrypt';
import { sequelize } from '../connection';
import {
  AlertaModel,
  CategoriaModel,
  GrupoModel,
  GrupoUsuarioModel,
  MedioPagoModel,
  PagoModel,
  SuscripcionModel,
  TokenCuentaModel,
  UsuarioModel,
} from '../models';
import { usarBaseDeTests } from '../testing/baseDeTests';
import { cargarDatosIniciales } from './index';

usarBaseDeTests();

test('carga todas las tablas con IDs consecutivos desde 1', async () => {
  const ids = async (filas: Promise<{ id: number }[]>): Promise<number[]> =>
    (await filas).map(({ id }) => id).sort((a, b) => a - b);
  const hasta = (total: number): number[] => Array.from({ length: total }, (_, i) => i + 1);

  assert.deepEqual(await ids(UsuarioModel.findAll()), hasta(15));
  assert.deepEqual(await ids(CategoriaModel.findAll()), hasta(6));
  assert.deepEqual(await ids(GrupoModel.findAll()), hasta(5));
  assert.deepEqual(await ids(MedioPagoModel.findAll()), hasta(23));
  assert.deepEqual(await ids(SuscripcionModel.findAll()), hasta(30));
  assert.deepEqual(await ids(PagoModel.findAll()), hasta(48));
  assert.deepEqual(await ids(AlertaModel.findAll()), hasta(28));
  assert.equal(await GrupoUsuarioModel.count(), 14);
  assert.equal(await TokenCuentaModel.count(), 0);
});

test('las cuentas quedan verificadas y conservan rol, estado y contraseña', async () => {
  const usuarios = await UsuarioModel.findAll({ order: ['id'] });

  assert.ok(usuarios.every(({ emailVerificadoEn }) => emailVerificadoEn !== null));
  assert.equal(new Set(usuarios.map(({ versionSesion }) => versionSesion)).size, 15);
  assert.deepEqual(
    usuarios.filter(({ rol }) => rol === 'admin').map(({ id }) => id),
    [1],
  );
  assert.equal(usuarios[3].estado, 'bloqueado');
  assert.equal(usuarios[14].estado, 'inactivo');
  assert.ok(await bcrypt.compare('AdminDemo123!', usuarios[0].passwordHash));
  assert.ok(await bcrypt.compare('ClienteDemo123!', usuarios[1].passwordHash));
});

test('cada suscripción usa un medio de su dueño y cada pago, el de su suscripción', async () => {
  const suscripciones = await SuscripcionModel.findAll({ include: ['medioPago', 'pagos'] });

  for (const { id, usuarioId, medioPagoId, medioPago, pagos } of suscripciones) {
    assert.equal(medioPago?.usuarioId, usuarioId, `suscripción ${id}`);
    assert.ok(pagos && pagos.length > 0, `suscripción ${id} sin pagos`);
    for (const pago of pagos) assert.equal(pago.medioPagoId, medioPagoId, `pago ${pago.id}`);
  }
  // Ningún medio queda sin usar ni repetido para el mismo usuario.
  assert.equal(new Set(suscripciones.map(({ medioPagoId }) => medioPagoId)).size, 23);
  const medios = await MedioPagoModel.findAll();
  assert.equal(new Set(medios.map((m) => `${m.usuarioId}-${m.nombre}`)).size, 23);
});

test('los administradores son miembros y las alertas son del dueño de la suscripción', async () => {
  for (const grupo of await GrupoModel.findAll({ include: ['miembros'] })) {
    assert.ok(
      grupo.miembros?.some(({ id }) => id === grupo.administradorId),
      grupo.nombre,
    );
  }
  for (const alerta of await AlertaModel.findAll({ include: ['suscripcion'] })) {
    assert.equal(alerta.suscripcion?.usuarioId, alerta.usuarioId, `alerta ${alerta.id}`);
  }
});

test('un registro nuevo en cualquier tabla no repite un ID', async () => {
  const transaction = await sequelize.transaction();
  const opciones = { transaction };
  try {
    const usuario = await UsuarioModel.create(
      {
        nombre: 'Nuevo',
        apellido: 'Usuario',
        email: 'nuevo@streamfamily.example',
        username: 'nuevo',
        passwordHash: 'hash',
        rol: 'cliente',
        estado: 'activo',
      },
      opciones,
    );
    const usuarioId = usuario.id;
    const token = await TokenCuentaModel.create(
      { usuarioId, tipo: 'verificacion', tokenHash: 'hash', venceEn: '2027-01-01T00:00:00.000Z' },
      opciones,
    );
    const categoria = await CategoriaModel.create({ nombre: 'Otra', descripcion: '' }, opciones);
    const grupo = await GrupoModel.create({ nombre: 'Otro', administradorId: usuarioId }, opciones);
    const medio = await MedioPagoModel.create(
      { usuarioId, nombre: 'Ualá', tipo: 'billetera' },
      opciones,
    );
    const suscripcion = await SuscripcionModel.create(
      {
        plataforma: 'Netflix',
        plan: 'Básico',
        costo: 100,
        moneda: 'ARS',
        frecuencia: 'mensual',
        fechaCobro: '2027-01-10',
        estado: 'activa',
        usuarioId,
        categoriaId: categoria.id,
        medioPagoId: medio.id,
      },
      opciones,
    );
    const pago = await PagoModel.create(
      {
        suscripcionId: suscripcion.id,
        fecha: '2027-01-10',
        monto: 100,
        moneda: 'ARS',
        medioPagoId: medio.id,
        estado: 'pagado',
      },
      opciones,
    );
    const alerta = await AlertaModel.create(
      {
        suscripcionId: suscripcion.id,
        usuarioId,
        diasAnticipacion: 3,
        fechaAviso: '2027-01-07',
        canal: 'email',
        estado: 'activa',
      },
      opciones,
    );

    assert.deepEqual(
      [usuario, token, categoria, grupo, medio, suscripcion, pago, alerta].map(({ id }) => id),
      [16, 1, 7, 6, 24, 31, 49, 29],
    );
  } finally {
    await transaction.rollback();
  }
});

test('si la base ya tiene datos no modifica nada', async () => {
  await CategoriaModel.update({ descripcion: 'Editada' }, { where: { id: 1 } });

  assert.equal(await cargarDatosIniciales(), false);

  assert.equal((await CategoriaModel.findByPk(1))?.descripcion, 'Editada');
  assert.equal(await UsuarioModel.count(), 15);
});
