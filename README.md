# Qik Accounts & Ledger

Prueba técnica full-stack para Qik Banco Digital. Permite iniciar sesión, abrir cuentas en DOP o USD, registrar créditos y débitos, y consultar saldos e historial.

- [Backend](backend/): API GraphQL con NestJS, PostgreSQL y Redis.
- [Frontend](frontend/): aplicación React Native con Expo para Android, iOS y web.

## Inicio rápido

Necesitas **Node.js 26**, **npm 11**, **Docker con Compose** y **OpenSSL** para generar un secreto local. Para evaluar la aplicación no hace falta instalar un emulador: se puede abrir en el navegador.

### 1. Configurar el entorno e iniciar PostgreSQL y Redis

Desde la raíz del repositorio:

```bash
cp .env.example .env    # Solo la primera vez; conserva un .env existente.
openssl rand -hex 32
```

Edita `.env` antes de iniciar los servicios. Usa el resultado de OpenSSL como `JWT_SECRET`, cambia `DB_PASSWORD` y define una contraseña de al menos 12 caracteres para `DEMO_USER_PASSWORD`. Para probar en web, configura también `CORS_ALLOWED_ORIGINS=http://localhost:8081`.

```bash
docker compose up -d --wait
```

No subas `.env` al repositorio. Si ya inicializaste el volumen de PostgreSQL, cambiar `DB_PASSWORD` en el archivo no cambia la contraseña del usuario existente.

### 2. Preparar e iniciar el backend

En una terminal, desde la raíz:

```bash
cd backend
npm ci
npm run migration:run
npm run seed:user
npm run start:dev
```

La API queda en `http://localhost:3000/graphql` si mantienes el puerto de ejemplo. El usuario de demostración usa el correo y la contraseña de `DEMO_USER_EMAIL` y `DEMO_USER_PASSWORD`. El comando de creación es solo para desarrollo y no cambia la contraseña si el usuario ya existe.

### 3. Abrir la aplicación web

En otra terminal, desde la raíz:

```bash
cd frontend
npm ci
EXPO_PUBLIC_GRAPHQL_URL=http://localhost:3000/graphql npm run web -- --localhost --port 8081
```

Abre `http://localhost:8081`. Si cambias el puerto del frontend, actualiza `CORS_ALLOWED_ORIGINS` con el origen exacto y reinicia el backend. Si prefieres un emulador o un dispositivo, consulta la [guía del frontend](frontend/README.md).

## Recorrido para la evaluación

1. En Inicio, comprueba que aparezca **Backend connected**. Abre **Open session** e inicia sesión con el usuario de demostración.
2. Vuelve a Inicio, abre **View accounts** y crea una cuenta de ahorros en DOP. El saldo inicial debe ser cero.
3. Desde el detalle, registra un crédito de **100.00** y un débito de **25.00**. El resumen debe mostrar saldo **75.00**, créditos **100.00** y débitos **25.00**.
4. Abre **View transactions**. Deben aparecer ambos movimientos. Aplica el filtro **Debits** para ver solo el débito.
5. Intenta debitar más de **75.00**. La operación debe rechazarse sin cambiar el saldo ni agregar un movimiento.

Para detener PostgreSQL y Redis sin borrar los datos, ejecuta `docker compose stop` desde la raíz.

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
- **REST:** Swagger está disponible en `/docs` y el JSON en `/docs-json`, solo en desarrollo. Documenta REST, no GraphQL.
- **Esquema GraphQL:** [backend/schema.gql](backend/schema.gql). Nest lo genera; no es necesario editarlo.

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
