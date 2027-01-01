# StreamFamily-Backend

API REST de **StreamFamily**, gestor de suscripciones de plataformas de streaming (Grupo 15).

Node.js + Express + TypeScript. En esta etapa los datos están mockeados: viven en memoria y se reinician cada vez que se reinicia el servidor.

El [diagrama entidad-relación](docs/der.pdf) documenta el modelo de datos del proyecto. Este prototipo todavía no se conecta a una base de datos persistente.

## URLs

| Entorno    | URL                                                     |
| ---------- | ------------------------------------------------------- |
| Producción | https://streamfamily-backend.onrender.com/api/v1        |
| Local      | http://localhost:3000/api/v1                            |
| Health     | https://streamfamily-backend.onrender.com/api/v1/health |
| Frontend   | https://streamfamily-frontend.onrender.com              |

> El backend está en el plan gratuito de Render: si no recibe peticiones durante 15 minutos se suspende, y la primera petición siguiente puede tardar unos 50 segundos.

## Recursos del proyecto

- **Frontend:** [repositorio](https://github.com/NCastellini/StreamFamily-Frontend) · [app publicada](https://streamfamily-frontend.onrender.com)
- **Tablero de tickets:** https://github.com/users/NCastellini/projects/2
- **Diagrama entidad-relación:** [docs/der.pdf](docs/der.pdf) (fuente en [docs/der.dbml](docs/der.dbml))
- **Colección Postman:** [docs/streamfamily.postman_collection.json](docs/streamfamily.postman_collection.json) (ver [Colección Postman](#colección-postman))

## Cómo levantarlo localmente

**Requisitos:** Node.js 22 y Docker con Compose (o un PostgreSQL 18 propio).

```bash
git clone https://github.com/NCastellini/StreamFamily-Backend.git
cd StreamFamily-Backend
npm ci
cp sample.env .env    # en Windows (PowerShell): copy sample.env .env
docker compose up -d --wait
npm run db:migrate
npm run db:seed
npm run dev
```

La API queda en `http://localhost:3000/api/v1`. Para comprobar que está viva:

```bash
curl http://localhost:3000/api/v1/health
```

### Base de datos local

`docker compose up -d --wait` levanta PostgreSQL 18 en el puerto **5433** y crea dos bases: `streamfamily` (desarrollo) y `streamfamily_test` (tests). Los valores de `sample.env` ya apuntan a ellas. Por ahora la API sigue usando los datos en memoria: los módulos se migran a la base en los próximos pasos.

| Comando                  | Qué hace                                    |
| ------------------------ | ------------------------------------------- |
| `docker compose stop`    | Detiene PostgreSQL y conserva los datos     |
| `docker compose down -v` | Elimina el contenedor y **todos los datos** |

Si usás un PostgreSQL propio, creá las dos bases y ajustá `DATABASE_URL` y `DATABASE_URL_TEST` en `.env`. El nombre de la base de tests debe terminar en `_test`.

### Migraciones

El esquema se crea solo con migraciones, escritas en TypeScript en `src/database/migrations/` y ejecutadas con Umzug. `npm run db:migrate` aplica las pendientes y `npm run db:migrate:undo` revierte la última. Para revertir todas, **con pérdida de los datos**:

```bash
npm run db:migrate:undo -- --todas
```

Para cambiar el esquema, agregá un archivo nuevo y sumalo a la lista de `migrations/index.ts`. No modifiques una migración que ya esté en `dev`.

### Datos iniciales

`npm run db:seed` carga los datos de prueba: usuarios (ya verificados), categorías, grupos, medios de pago, suscripciones, pagos y alertas. Solo funciona si la base está vacía: si ya hay datos, avisa y no modifica nada.

Para volver a empezar, **borrando todos los datos** de la base de desarrollo:

```bash
npm run db:migrate:undo -- --todas
npm run db:migrate
npm run db:seed
```

### Tests

`npm test` necesita PostgreSQL levantado (`docker compose up -d --wait`). Usa solo la base de `DATABASE_URL_TEST`, aplica las migraciones y carga los datos iniciales por su cuenta. El reinicio se niega a correr si `NODE_ENV` no es `test` o si el nombre de la base no termina en `_test`.

Los archivos corren de a uno porque comparten la base. En un test nuevo que la use, llamá a `usarBaseDeTests()`, de `src/database/testing/baseDeTests.ts`, al principio del archivo.

## Colección Postman

Importá [StreamFamily API](docs/streamfamily.postman_collection.json) en Postman. Con `baseUrl` apuntando a `http://localhost:3000/api/v1`, ejecutá **Auth (Negrete)** antes de **Grupos (Negrete)** y **Control de acceso (Negrete)** para cargar el token de cada rol. Corré la colección completa contra una instancia local, ya que contiene solicitudes de alta, edición y baja. Para comprobar la instancia publicada, cambiá `baseUrl` y ejecutá únicamente las consultas y los inicios de sesión que necesites.

## Variables de entorno

Se definen en `.env` (no se sube al repo). La plantilla está en `sample.env`.

| Variable            | Descripción                                        |
| ------------------- | -------------------------------------------------- |
| `PORT`              | Puerto del servidor (por defecto 3000)             |
| `NODE_ENV`          | `development`, `production` o `test`               |
| `CORS_ORIGIN`       | Orígenes permitidos, separados por coma            |
| `JWT_SECRET`        | Secreto para firmar los tokens                     |
| `DATABASE_URL`      | Conexión a PostgreSQL                              |
| `DATABASE_URL_TEST` | Base de los tests; se usa solo con `NODE_ENV=test` |

En producción (`NODE_ENV=production`) son obligatorias `PORT`, `CORS_ORIGIN`, `JWT_SECRET` y `DATABASE_URL`: `CORS_ORIGIN` no puede ser `*` y `JWT_SECRET` debe tener al menos 32 caracteres.

## Scripts

| Comando                   | Qué hace                                              |
| ------------------------- | ----------------------------------------------------- |
| `npm run dev`             | Desarrollo con recarga automática                     |
| `npm run build`           | Compila TypeScript a `dist/`                          |
| `npm start`               | Ejecuta la versión compilada                          |
| `npm run db:migrate`      | Aplica las migraciones pendientes                     |
| `npm run db:migrate:undo` | Revierte la última migración                          |
| `npm run db:migrate:prod` | Aplica las migraciones con la versión compilada       |
| `npm run db:seed`         | Carga los datos iniciales, solo si la base está vacía |
| `npm run db:seed:prod`    | Carga los datos iniciales con la versión compilada    |
| `npm test`                | Corre todos los tests, de a un archivo                |
| `npm run lint`            | Revisa el código con ESLint                           |
| `npm run lint:fix`        | Corrige automáticamente lo que pueda                  |
| `npm run format`          | Formatea todo con Prettier                            |
| `npm run format:check`    | Verifica el formato sin modificar archivos            |

## Deploy

Render (Web Service) desde la rama `main`, con auto-deploy en cada commit.

- **Build:** `npm ci --include=dev && npm run build`
- **Start:** `npm run start`
- **Health check:** `/api/v1/health`
- **Variables:** `NODE_ENV=production`, `JWT_SECRET`, `CORS_ORIGIN` y `DATABASE_URL`.
- **CORS en producción:** `CORS_ORIGIN` acepta varias URLs separadas por coma; en Render incluye `http://localhost:5173` y el front publicado, `https://streamfamily-frontend.onrender.com`.

Flujo de ramas: cada integrante trabaja en `feat/<apellido>-<modulo>` → PR a `dev` → PR de `dev` a `main` para publicar.

## Formato de las respuestas

Todas las respuestas tienen la forma `{ msg, code, data }`. Los listados agregan `meta` con el paginado:

```json
{
  "msg": "Ok",
  "code": 200,
  "data": [],
  "meta": { "page": 1, "limit": 10, "total": 30, "totalPages": 3 }
}
```

Los listados aceptan `page`, `limit` (máx. 100), `sortBy`, `order` (`asc` | `desc`), `q` (búsqueda de texto) y filtros propios de cada módulo.

| Código | Significado                                            |
| ------ | ------------------------------------------------------ |
| 400    | Datos inválidos (body, query o id)                     |
| 401    | Falta el token o es inválido                           |
| 403    | El usuario no tiene permiso (por ejemplo, no es admin) |
| 404    | El recurso o la ruta no existe                         |
| 409    | Conflicto (duplicado, estado repetido, recurso en uso) |
| 422    | Una referencia a otro recurso no es válida             |
| 503    | La base de datos no está disponible                    |

## Autenticación

Las rutas, salvo `/health` y las de `/auth` (menos `/auth/me`), requieren un token JWT:

1. `POST /api/v1/auth/login` con `username` (o `email`) y `password`.
2. La respuesta trae `data.token`.
3. En cada petición: header `Authorization: Bearer <token>`.

```bash
curl -X POST http://localhost:3000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"lucia.fernandez","password":"AdminDemo123!"}'
```

Hay dos roles: `admin` y `cliente`. Las rutas marcadas como **admin** devuelven 403 a un cliente.

Bloquear, dar de baja o cambiar el rol de una cuenta invalida sus JWT desde la siguiente
petición protegida (401). Reactivar la cuenta o restaurar el rol requiere un nuevo login.
Las demás cuentas conservan su sesión. En esta etapa las versiones de sesión viven en
memoria junto con los usuarios: reiniciar el backend requiere volver a iniciar sesión.

### Usuarios de prueba

| Username          | Password          | Rol     | Para probar                         |
| ----------------- | ----------------- | ------- | ----------------------------------- |
| `lucia.fernandez` | `AdminDemo123!`   | admin   | Acceso completo                     |
| `martin.gomez`    | `ClienteDemo123!` | cliente | Uso normal                          |
| `diego.lopez`     | `ClienteDemo123!` | cliente | Cuenta bloqueada (rechaza el login) |

Los clientes 2 a 15 comparten la contraseña `ClienteDemo123!`. Más detalle en [`src/modules/usuarios/README.md`](src/modules/usuarios/README.md).

## Endpoints

Base: `/api/v1`. **Acceso:** 🔓 público · 🔑 con token · 👑 solo admin.

### Auth · `/auth`

| Método | Ruta        | Acceso | Descripción                       |
| ------ | ----------- | ------ | --------------------------------- |
| POST   | `/login`    | 🔓     | Inicia sesión y devuelve el token |
| POST   | `/register` | 🔓     | Registro (simulado)               |
| POST   | `/recover`  | 🔓     | Recuperar contraseña (simulado)   |
| GET    | `/me`       | 🔑     | Datos del usuario del token       |

### Usuarios · `/usuarios`

| Método | Ruta                  | Acceso | Descripción                     |
| ------ | --------------------- | ------ | ------------------------------- |
| GET    | `/`                   | 👑     | Lista paginada                  |
| GET    | `/:id`                | 👑     | Detalle                         |
| POST   | `/`                   | 👑     | Alta                            |
| PUT    | `/:id`                | 👑     | Reemplazo                       |
| PATCH  | `/:id`                | 👑     | Modificación parcial            |
| PATCH  | `/:id/estado`         | 👑     | Activar, bloquear o dar de baja |
| POST   | `/:id/reset-password` | 👑     | Resetear contraseña (simulado)  |
| DELETE | `/:id`                | 👑     | Baja                            |

### Categorías · `/categorias`

| Método | Ruta   | Acceso | Descripción                                 |
| ------ | ------ | ------ | ------------------------------------------- |
| GET    | `/`    | 🔑     | Lista paginada                              |
| GET    | `/:id` | 🔑     | Detalle                                     |
| POST   | `/`    | 👑     | Alta                                        |
| PUT    | `/:id` | 👑     | Reemplazo                                   |
| PATCH  | `/:id` | 👑     | Modificación parcial                        |
| DELETE | `/:id` | 👑     | Baja (409 si tiene suscripciones asociadas) |

### Suscripciones · `/suscripciones`

| Método | Ruta          | Acceso | Descripción                                       |
| ------ | ------------- | ------ | ------------------------------------------------- |
| GET    | `/`           | 🔑     | Lista paginada                                    |
| GET    | `/:id`        | 🔑     | Detalle                                           |
| POST   | `/`           | 🔑     | Alta                                              |
| PUT    | `/:id`        | 🔑     | Reemplazo                                         |
| PATCH  | `/:id`        | 🔑     | Modificación parcial                              |
| PATCH  | `/:id/estado` | 🔑     | Cambiar estado: `activa`, `pausada` o `cancelada` |
| DELETE | `/:id`        | 🔑     | Baja                                              |

**Query de `GET /`:** `q` (plataforma y plan) y filtros `categoriaId`, `grupoId`, `usuarioId`, `medioPagoId`, `moneda` (`ARS` | `USD`), `frecuencia` (`mensual` | `trimestral` | `anual`) y `estado`.

**Body de POST / PUT** (`grupoId` es opcional o `null`; `estado` por defecto `activa`):

```json
{
  "plataforma": "Netflix",
  "plan": "Premium",
  "costo": 9999,
  "moneda": "ARS",
  "frecuencia": "mensual",
  "fechaCobro": "2026-12-10",
  "medioPagoId": 1,
  "categoriaId": 1,
  "usuarioId": 2,
  "grupoId": 1
}
```

| Código | Cuándo                                                                                     |
| ------ | ------------------------------------------------------------------------------------------ |
| 400    | `medioPagoId`, `categoriaId`, `usuarioId` o `grupoId` no existen                           |
| 400    | El usuario está bloqueado o dado de baja                                                   |
| 400    | `plataforma` o `plan` superan los 100 caracteres                                           |
| 409    | Se cambia al estado que ya tiene                                                           |
| 409    | Se intenta borrar una suscripción con pagos o alertas (se cancela con `PATCH /:id/estado`) |

**Acceso por usuario:** el admin ve y modifica todas. Un cliente ve las suyas y las de los grupos familiares de los que es miembro, pero solo modifica las suyas.

| Código | Cuándo (cliente)                                                                         |
| ------ | ---------------------------------------------------------------------------------------- |
| 404    | La suscripción no existe o no la puede ver (mismo mensaje en los dos casos)              |
| 403    | Modifica una suscripción de su grupo que no es suya                                      |
| 403    | Crea o mueve una suscripción a nombre de otro usuario o a un grupo del que no es miembro |

En los listados se ignora `?usuarioId=` para los clientes. `GET /medios-pago/:id/suscripciones` aplica la misma regla.

### Medios de pago · `/medios-pago`

| Método | Ruta                 | Acceso | Descripción                                    |
| ------ | -------------------- | ------ | ---------------------------------------------- |
| GET    | `/`                  | 🔑     | Lista paginada (`q` por nombre, filtro `tipo`) |
| GET    | `/:id`               | 🔑     | Detalle                                        |
| GET    | `/:id/suscripciones` | 🔑     | Suscripciones que se pagan con ese medio       |
| POST   | `/`                  | 🔑     | Alta                                           |
| PUT    | `/:id`               | 🔑     | Reemplazo                                      |
| PATCH  | `/:id`               | 🔑     | Modificación parcial                           |
| DELETE | `/:id`               | 🔑     | Baja (409 si está en uso)                      |

`tipo`: `tarjeta_credito`, `tarjeta_debito`, `billetera` o `transferencia`. Nunca se guarda el número de tarjeta: `ultimosDigitos` acepta solo 4 dígitos o `null`.

### Grupos · `/grupos`

| Método | Ruta                    | Acceso | Descripción                        |
| ------ | ----------------------- | ------ | ---------------------------------- |
| GET    | `/`                     | 🔑     | Lista paginada                     |
| GET    | `/:id`                  | 🔑     | Detalle                            |
| GET    | `/:id/resumen`          | 🔑     | Gasto mensual del grupo por moneda |
| POST   | `/`                     | 🔑     | Alta                               |
| PUT    | `/:id`                  | 🔑     | Reemplazo                          |
| PATCH  | `/:id`                  | 🔑     | Modificación parcial               |
| DELETE | `/:id`                  | 🔑     | Baja                               |
| POST   | `/:id/miembros`         | 🔑     | Agregar un miembro                 |
| DELETE | `/:id/miembros/:userId` | 🔑     | Quitar un miembro                  |

La [consulta previa al alta de un miembro](src/modules/grupos/README.md#consulta-previa-al-alta-de-un-miembro) permite verificar el nombre por ID antes de incorporarlo al grupo.

### Pagos · `/pagos`

| Método | Ruta     | Acceso | Descripción                               |
| ------ | -------- | ------ | ----------------------------------------- |
| GET    | `/`      | 🔑     | Historial paginado                        |
| GET    | `/total` | 🔑     | Total pagado (opcional `?suscripcionId=`) |
| GET    | `/:id`   | 🔑     | Detalle                                   |
| POST   | `/`      | 🔑     | Registrar un pago                         |
| PUT    | `/:id`   | 🔑     | Reemplazo                                 |
| PATCH  | `/:id`   | 🔑     | Modificación parcial                      |
| DELETE | `/:id`   | 🔑     | Baja                                      |

### Dashboard · `/dashboard`

| Método | Ruta            | Acceso | Descripción                                          |
| ------ | --------------- | ------ | ---------------------------------------------------- |
| GET    | `/resumen`      | 🔑     | Gasto mensual y anual en ARS y suscripciones activas |
| GET    | `/categorias`   | 🔑     | Gasto mensual y porcentaje por categoría             |
| GET    | `/renovaciones` | 🔑     | Renovaciones próximas (`?dias=`, por defecto 30)     |

### Métricas · `/admin/metricas`

| Método | Ruta | Acceso | Descripción                                                                                  |
| ------ | ---- | ------ | -------------------------------------------------------------------------------------------- |
| GET    | `/`  | 👑     | Totales de usuarios y grupos, suscripciones activas, ranking de plataformas y gasto promedio |

Más detalle en [`src/modules/metricas/README.md`](src/modules/metricas/README.md).

### Alertas · `/alertas`

Ver la sección [Alertas](#alertas) más abajo.

## Moneda de presentación del prototipo

Dashboard y Métricas presentan sus resultados en **ARS**. Las suscripciones
pueden registrar costos en ARS o USD:

- Los importes en ARS se utilizan sin conversión.
- Los importes en USD se convierten con una cotización mock fija de
  **1 USD = 1200 ARS**, conservada para el prototipo en ambos módulos.
- Es un valor ficticio de demostración, no una cotización real ni actualizada
  automáticamente. Si cambia, debe actualizarse en ambos módulos.
- Para los indicadores mensuales, el costo trimestral se divide por 3 y el anual
  por 12; el mensual se utiliza sin dividir.

## Alertas

Avisos de vencimiento de suscripciones. Base: `/api/v1/alertas` · Datos en memoria (se reinician al reiniciar el servidor).

| Método | Ruta               | Descripción                                                                   | Éxito |
| ------ | ------------------ | ----------------------------------------------------------------------------- | ----- |
| GET    | `/`                | Lista paginada con filtros y orden                                            | 200   |
| GET    | `/proximas?dias=7` | Vencimientos de suscripciones activas en los próximos N días                  | 200   |
| GET    | `/:id`             | Detalle de una alerta                                                         | 200   |
| POST   | `/`                | Crea una alerta (todos los campos obligatorios)                               | 201   |
| PUT    | `/:id`             | Reemplaza la alerta (todos los campos obligatorios)                           | 200   |
| PATCH  | `/:id`             | Modifica solo los campos enviados                                             | 200   |
| DELETE | `/:id`             | Elimina la alerta                                                             | 200   |
| POST   | `/:id/enviar`      | Simula el envío del aviso por email (solo lo deja en la consola del servidor) | 200   |

**Query de `GET /`:** `page`, `limit` (máx. 100), `sortBy` (cualquier campo excepto `canal`), `order` (`asc` | `desc`), `estado`, `suscripcionId`, `usuarioId`, `desde` y `hasta` (rango de `fechaAviso`, `YYYY-MM-DD`).

**`GET /proximas`:** `dias` es opcional (por defecto 7, máximo 90). Toma "hoy" en hora argentina.

**Body de POST / PUT** (`diasAnticipacion`: 1–30, `fechaAviso`: `YYYY-MM-DD`, `canal`: `email`, `estado`: `activa` | `descartada`; `id` y `creadaEn` los genera la API):

```json
{
  "suscripcionId": 1,
  "usuarioId": 2,
  "diasAnticipacion": 3,
  "fechaAviso": "2026-12-10",
  "canal": "email",
  "estado": "activa"
}
```

**Acceso por usuario:** el admin ve y modifica todas las alertas. Un cliente solo ve y modifica sus propias alertas; en el listado se ignora `?usuarioId=`. `GET /proximas` muestra solo los vencimientos de las suscripciones que el usuario puede ver (las suyas y las de sus grupos familiares), y `tieneAlertaActiva` considera solo sus propias alertas.

**Errores:**

| Código | Cuándo                                                                          |
| ------ | ------------------------------------------------------------------------------- |
| 400    | Body o id inválido, campo no permitido, o PATCH vacío                           |
| 403    | Se intenta crear o mover una alerta a nombre de otro usuario                    |
| 404    | La alerta no existe o pertenece a otro usuario (mismo mensaje en los dos casos) |
| 409    | Se intenta enviar una alerta `descartada`                                       |
| 422    | La suscripción no existe o el usuario no es su dueño                            |
