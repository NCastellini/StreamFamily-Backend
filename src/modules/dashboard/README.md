# Módulo Dashboard

Datos de la pantalla principal: gasto mensual y anual, distribución por categoría y próximas renovaciones.

Ubicación: `src/modules/dashboard/`

## Alcance de los datos

El dashboard muestra **solo el gasto propio** del usuario autenticado. El gasto del grupo se consulta en `GET /api/v1/grupos/:id/resumen`.

| Rol     | Suscripciones que se consideran                   |
| ------- | ------------------------------------------------- |
| cliente | Sus suscripciones con estado `activa` (`esDueno`) |
| admin   | Todas las suscripciones con estado `activa`       |

La moneda de referencia no modifica qué datos ve cada usuario, solo cómo se presentan los importes.

## Autenticación

Todos los endpoints requieren token (`Authorization: Bearer <token>`). Sin token o con token inválido responden 401.

## Moneda de referencia

Los importes siguen la preferencia `monedaReferencia` (`'ARS' | 'USD'`, por defecto `'ARS'`) del usuario autenticado.

- Se lee del service de Usuarios en cada request, no del JWT, para que un cambio hecho con `PATCH /api/v1/usuarios/me` se refleje sin volver a iniciar sesión.
- Todo se calcula internamente en ARS y se convierte una sola vez al final, redondeando a 2 decimales.
- Cotización: constante `COTIZACION_USD_ARS` del service del dashboard (mockeada en 1200).
  - ARS → USD: `ars / cotización`
  - USD → ARS: `usd × cotización`

| Endpoint                  | Campo                        | ¿Sigue la preferencia?            |
| ------------------------- | ---------------------------- | --------------------------------- |
| `/dashboard/resumen`      | `gastoMensual`, `gastoAnual` | Sí                                |
| `/dashboard/resumen`      | `monedaReferencia`           | Refleja la preferencia            |
| `/dashboard/resumen`      | `cotizacionUsdArs`           | No (siempre USD→ARS)              |
| `/dashboard/categorias`   | `gastoMensual`               | Sí                                |
| `/dashboard/categorias`   | `porcentaje`                 | No (es una proporción)            |
| `/dashboard/renovaciones` | `costo`, `moneda`            | No (es lo que se cobra realmente) |
| `/dashboard/renovaciones` | `costoConvertido`            | Sí                                |

## Cálculo del gasto mensual

Solo suman las suscripciones activas. El costo de cada una se convierte a ARS y se prorratea por frecuencia:

| Frecuencia   | Meses que cubre cada cobro |
| ------------ | -------------------------- |
| `mensual`    | 1                          |
| `trimestral` | 3                          |
| `anual`      | 12                         |

`gastoAnual = gastoMensual × 12`.

## Endpoints

Base: `/api/v1/dashboard`

### `GET /dashboard/resumen`

Gasto mensual y anual consolidado.

```json
{
  "msg": "Ok",
  "code": 200,
  "data": {
    "monedaReferencia": "ARS",
    "cotizacionUsdArs": 1200,
    "gastoMensual": 38500.5,
    "gastoAnual": 462006,
    "suscripcionesActivas": 4
  }
}
```

### `GET /dashboard/categorias`

Distribución del gasto mensual por categoría, ordenada de mayor a menor. Los porcentajes suman ~100. Sin suscripciones activas devuelve `[]`.

```json
{
  "msg": "Ok",
  "code": 200,
  "data": [
    {
      "categoriaId": 1,
      "categoria": "Video",
      "moneda": "ARS",
      "gastoMensual": 25000,
      "porcentaje": 64.94
    },
    {
      "categoriaId": 2,
      "categoria": "Música",
      "moneda": "ARS",
      "gastoMensual": 13500.5,
      "porcentaje": 35.06
    }
  ]
}
```

### `GET /dashboard/renovaciones?dias=30`

Próximas renovaciones de suscripciones activas, de la más cercana a la más lejana.

| Parámetro | Descripción                                                                   | Default |
| --------- | ----------------------------------------------------------------------------- | ------- |
| `dias`    | Ventana en días a partir de hoy (inclusive). Un valor inválido usa el default | 30      |

```json
{
  "msg": "Ok",
  "code": 200,
  "data": [
    {
      "suscripcionId": 3,
      "plataforma": "Netflix",
      "plan": "Estándar",
      "fechaProximoCobro": "2026-12-03",
      "costo": 9.99,
      "moneda": "USD",
      "costoConvertido": 11988,
      "diasRestantes": 4
    }
  ]
}
```

Estos endpoints no son listados paginados, por lo que la respuesta no incluye `meta`.

## Errores

Formato unificado, con `data: null`.

| Código | Cuándo                     |
| ------ | -------------------------- |
| 401    | Sin token o token inválido |
| 500    | Error inesperado           |

## Dependencias

Se usan los services de otros módulos, nunca sus mocks:

- **Suscripciones:** `getAll()` para las suscripciones del usuario.
- **Categorías:** `getById()` para el nombre de cada categoría.
- **Usuarios:** `getById()` para leer `monedaReferencia`.
- **Acceso:** `esDueno` para filtrar las suscripciones propias de un cliente.

## Pruebas manuales (PowerShell)

```powershell
$base = "http://localhost:3000/api/v1"
$token = "<token de login>"
$h = @{ Authorization = "Bearer $token" }

Invoke-RestMethod "$base/dashboard/resumen" -Headers $h
Invoke-RestMethod "$base/dashboard/categorias" -Headers $h
Invoke-RestMethod "$base/dashboard/renovaciones?dias=15" -Headers $h
```

Para ver el efecto de la moneda, cambiá la preferencia y repetí el request:

```powershell
Invoke-RestMethod -Method Patch -Uri "$base/usuarios/me" -Headers $h `
  -ContentType "application/json" -Body '{"monedaReferencia":"USD"}'
Invoke-RestMethod "$base/dashboard/resumen" -Headers $h
```

## Notas

- La cotización es simulada. Al reemplazarla por una real, debe seguir siendo única y compartida con `/grupos/:id/resumen` para que ambos módulos muestren importes consistentes.
- El resumen del grupo (`/grupos/:id/resumen`) es independiente de este módulo y no sigue la preferencia salvo que Grupos lo defina.
