# Guía de la demo

La instalación y los comandos básicos están en el [README principal](../README.md). Esta guía explica qué hace el script, cómo abrir el proyecto en un iPhone y cómo ejecutar las pruebas.

## Qué hace el script

En ambos modos, el script inicia PostgreSQL y Redis, aplica las migraciones, prepara el usuario de demostración y arranca Nest y Expo. Crea `.env` con valores locales si no existe; no sobrescribe uno existente. En web agrega `http://localhost:8081` a CORS para esa ejecución, sin guardar el cambio en `.env`.

Usa un solo modo a la vez. Con `Ctrl+C` se detienen Nest y Expo. Para detener también PostgreSQL y Redis sin borrar sus datos, ejecuta `docker compose stop` desde la raíz.

## Si el iPhone no abre el proyecto

- Conecta el iPhone y la computadora al mismo router y permite el acceso a la red local en Expo Go. La cuenta de Expo debe ser la misma en ambos dispositivos.
- En Safari, abre `http://<IP-local>:8081/status` para comprobar Expo y `http://<IP-local>:3000/health` para comprobar el backend. Si cambiaste `PORT` en `.env`, usa ese puerto para el backend.
- Si la computadora tiene varias interfaces, ejecuta `npm run demo -- --mobile --host <IP-local>`. Si el firewall bloquea la conexión, permite los puertos TCP de Expo y Nest solo desde la IP del teléfono. No necesitas un túnel para probar por la red local.

## Variables de entorno

| Variable | Para qué sirve |
| --- | --- |
| `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD` | Conexión de PostgreSQL. Los valores locales de ejemplo corresponden a Docker Compose. |
| `REDIS_HOST`, `REDIS_PORT`, `REDIS_CACHE_TTL_SECONDS` | Conexión y duración de caché; un tiempo de vida de `0` la desactiva. |
| `PORT`, `NODE_ENV` | Puerto y modo del backend. Usa `development` para la demo. |
| `CORS_ALLOWED_ORIGINS` | Orígenes web exactos separados por comas. Vacío significa que CORS está desactivado. |
| `JWT_SECRET`, `JWT_EXPIRES_IN_SECONDS` | Secreto y duración del token de acceso. No compartas el secreto. |
| `DEMO_USER_EMAIL`, `DEMO_USER_PASSWORD` | Credenciales del usuario de demostración local. |
| `EXPO_PUBLIC_GRAPHQL_URL` | URL pública de GraphQL para Expo. No pongas secretos en variables `EXPO_PUBLIC_`. |

## Pruebas

Desde `backend/` y `frontend/`, respectivamente, ejecuta `npm test` para las pruebas unitarias. Las pruebas de integración necesitan PostgreSQL local y usan exclusivamente `qik_ledger_test`.

Con los servicios activos, crea la base de pruebas **si todavía no existe** (desde la raíz; reemplaza `qik` si cambiaste `DB_USER`):

```bash
docker compose exec postgres createdb -U qik qik_ledger_test
```

Ejecuta en este orden para que las pruebas del backend apliquen las migraciones de la base de pruebas antes de la integración del frontend:

```bash
npm --prefix backend run test:integration
npm --prefix backend run test:e2e
npm --prefix frontend run test:integration
```

La integración del frontend usa Apollo contra Nest por HTTP. Verifica el aislamiento entre usuarios, el alta de cuentas, la idempotencia, el rechazo por falta de fondos, el historial y el resumen. No prueba la interfaz en un dispositivo físico.

## Referencia de la API

- **GraphQL:** `POST /graphql`. En desarrollo puedes abrir `/graphql` para usar GraphiQL.
- **Estado:** `GET /health` devuelve `{"status":"ok"}`. En GraphQL, `query { health }` devuelve `OK`. Ninguno valida que la base de datos o Redis estén listos.

- **Esquema GraphQL:** [backend/schema.gql](../backend/schema.gql). Nest lo genera; no es necesario editarlo.

### Inicio de sesión y cuentas

```graphql
mutation Login($input: LoginInput!) {
  login(input: $input) { accessToken tokenType }
}
```

Variables: `{"input":{"email":"demo@example.com","password":"<contraseña de demo>"}}`. En operaciones protegidas envía el resultado en `Authorization: Bearer <accessToken>`.

```graphql
query ListAccounts {
  accounts { id accountNumber currency balance }
}

query AccountDetails($id: ID!) {
  account(id: $id) { id accountNumber status currency balance }
}

mutation CreateAccount {
  createAccount(input: { type: SAVINGS, currency: DOP }) { id status balance }
}
```

### Movimientos y resumen

```graphql
mutation RegisterMovement($input: RegisterTransactionInput!) {
  registerTransaction(input: $input) { id amount balanceAfter }
}

query Statement($input: ListTransactionsInput!, $accountId: ID!) {
  transactions(input: $input) {
    items { id type amount createdAt }
    total
    totalPages
  }
  balanceSummary(accountId: $accountId) { balance totalCredits totalDebits }
}
```

Los importes viajan como cadenas de enteros en unidades menores: `"140000"` representa **RD$1,400.00**. Los movimientos usan `CREDIT` o `DEBIT` y una clave de idempotencia UUID por operación. Si reintentas una operación sin confirmar, usa la misma clave y exactamente los mismos datos. Reutilizarla con datos distintos genera un conflicto.

El historial acepta `accountId`, filtro opcional `type`, fechas ISO 8601 `from` y `to`, y paginación `page` y `limit` (1 y 20 por defecto; límite máximo de 100). GraphQL puede responder HTTP 200 con errores: revisa `errors[].extensions.code`, por ejemplo `UNAUTHENTICATED`, `ACCOUNT_NOT_FOUND`, `INSUFFICIENT_FUNDS` o `IDEMPOTENCY_CONFLICT`.

## Decisiones importantes

- **Integridad financiera.** PostgreSQL es la fuente de verdad. El backend actualiza saldo y movimiento en la misma transacción, verifica al titular y usa `bigint` para evitar redondeos.
- **Caché.** Redis guarda solo la primera página sin filtros del historial. La autorización y los saldos se consultan en PostgreSQL. Si Redis falla, la consulta sigue usando PostgreSQL.
- **Seguridad.** Argon2id protege contraseñas y los JWT tienen una duración limitada. GraphQL limita el tamaño del cuerpo a 64 KiB, la complejidad de las consultas y los intentos de inicio de sesión. Para un despliegue real, usa HTTPS y mantén PostgreSQL y Redis en una red privada.
- **Migraciones.** TypeORM no sincroniza el esquema automáticamente. Desde `backend/`, usa `npm run migration:show` para consultar su estado y `npm run migration:run` para aplicar pendientes.
