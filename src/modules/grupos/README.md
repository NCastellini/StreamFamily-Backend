# Acceso a grupos

Las rutas de `/api/v1/grupos` requieren un token. Un cliente solo puede listar sus grupos y consultar su detalle y resumen. El listado usa el ID del token aunque la consulta incluya `usuarioId`. El administrador del sistema puede consultar y gestionar todos los grupos y filtrar el listado por usuario.

| Situación | Respuesta |
| --- | --- |
| Un cliente consulta o intenta modificar un grupo ajeno, incluso para agregarse como miembro | 404, igual que para un grupo inexistente |
| Un cliente crea un grupo a nombre de otro administrador | 403 |
| Un administrador intenta eliminar un grupo con suscripciones activas, pausadas o canceladas | 409; primero debe desvincular todas las suscripciones |
| Un miembro que no administra el grupo intenta editarlo, eliminarlo, agregar miembros o quitar a otro | 403 |
| Un miembro que no administra el grupo se quita a sí mismo | 200; pierde el acceso al grupo |

El administrador del grupo puede editarlo, eliminarlo y gestionar sus miembros. Para quitar al administrador actual, primero hay que transferir la administración a otro miembro. De lo contrario se devuelve 409, incluso con rol de administrador del sistema.

## Consulta previa al alta de un miembro

`GET /api/v1/grupos/:id/miembros/candidatos/:userId` requiere el mismo permiso que el alta. Si el usuario está activo y todavía no pertenece al grupo, responde `200` con `data` que contiene únicamente `id`, `nombre` y `apellido`. La consulta deja intacta la lista de miembros.

- `400` si el ID es inválido o no corresponde a una cuenta disponible.
- `401` si falta una sesión válida.
- `403` si el miembro autenticado no administra el grupo.
- `404` si el grupo no existe o el cliente no pertenece a él.
- `409` si el usuario ya pertenece al grupo.

Al confirmar el alta, `POST /api/v1/grupos/:id/miembros` recibe `{ "usuarioId": 6 }` y vuelve a validar los permisos, el estado de la cuenta y que aún no sea miembro.
