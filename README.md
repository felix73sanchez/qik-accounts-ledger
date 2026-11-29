# Qik Accounts & Ledger Service

Full-stack technical assessment for Qik Banco Digital.

## Overview

A banking accounts and ledger management system focused on
financial data integrity, clean architecture, modularity
and automated testing.

## Technology Stack

- NestJS
- TypeScript
- GraphQL
- PostgreSQL
- TypeORM
- Redis
- React Native
- Docker
- Jest

## Project Structure

- backend: NestJS API
- frontend: React Native application (not part of this backend delivery)

## Local Development

### Prerequisites

- Node.js 26 (verified with 26.12.0)
- npm 11
- Docker
- Docker Compose

### Start infrastructure

```bash
cp .env.example .env
docker compose up -d --wait
```

### Start backend

```bash
cd backend
npm ci
npm run start:dev
```

### Stop infrastructure

```bash
docker compose down
```
### Database migrations

Generate a migration:

```bash
cd backend
npm run migration:generate -- src/shared/infrastructure/database/migrations/MigrationName
```

Apply pending migrations:

```bash
npm run migration:run
```

Check migration status:

```bash
npm run migration:show
```

Revert the latest migration:

```bash
npm run migration:revert
```

Automatic schema synchronization is disabled.
All database schema changes must be managed through migrations.

### Integration tests

Integration tests require a dedicated PostgreSQL database.

Create the test database:

```bash
docker compose exec postgres createdb -U qik qik_ledger_test
```

Run integration tests:

```bash
cd backend
npm run test:integration
```

Integration tests verify:

- Transaction atomicity.
- Successful commits.
- Application-level rollback.
- Database-level rollback.
- Concurrent debit operations.
- Financial consistency.

The test suite uses a dedicated database and applies
the application's database migrations before execution.

### Demo user

Configure the following environment variables:

- `DEMO_USER_EMAIL`
- `DEMO_USER_PASSWORD`
- `JWT_SECRET`
- `JWT_EXPIRES_IN_SECONDS`

Generate a JWT secret:

```bash
openssl rand -hex 32
```

Apply database migrations and create the demo user:

```bash
cd backend
npm run migration:run
npm run seed:user
```

The seed is intended exclusively for development.

Authentication uses Argon2id for password hashing
and short-lived JWT access tokens.

## GraphQL API

The backend exposes a GraphQL API using NestJS,
Apollo Server, and the code-first approach.

### Endpoint

http://localhost:3000/graphql

Set `NODE_ENV=development` to enable GraphiQL and schema introspection.
Open `/graphql` in a browser to use GraphiQL. Both are disabled outside development.

Run backend commands from `backend/`: Nest generates `backend/schema.gql`
from the code-first resolvers at startup outside test mode. Test suites use
in-memory schemas. Do not edit the generated file by hand.

### Health Check

Execute the following GraphQL query:

    query {
      health
    }

Expected response:

    {
      "data": {
        "health": "OK"
      }
    }

### Monetary Amounts

Financial fields use decimal integer strings in minor currency units to
preserve the full precision of the internal `bigint` values. Never send
financial amounts as JSON numbers.

For example, "140000" DOP represents RD$1,400.00.

### End-to-End Tests

The GraphQL E2E suites use Supertest. The full application suite requires
local PostgreSQL and runs migrations only in `qik_ledger_test`. Other suites
exercise the transport without a database. Fixtures are independently created
and removed for each full-application test.
The `health` query confirms that GraphQL responds; it does not check database
or cache readiness.

    cd backend
    npm run test:e2e

### Protecting GraphQL Resolvers

Import `AuthModule` into the module that declares the resolver. Apply
`@UseGuards(GraphqlAuthGuard)` to require an `Authorization: Bearer <token>` header,
then use `@CurrentUser()` to read the verified user identity. The existing
`health` query remains public.

### Login

Send this mutation to `POST /graphql` with an email and password belonging to a
seeded user:

```graphql
mutation Login($input: LoginInput!) {
  login(input: $input) {
    accessToken
    tokenType
  }
}
```

Variables: `{"input":{"email":"demo@example.com","password":"<demo password>"}}`.
Send the returned token as `Authorization: Bearer <accessToken>` on protected
operations. Do not store credentials or tokens in committed examples.

### Accounts

Use a Bearer token for all account operations. Clients provide only the account
type and currency; ownership comes from the verified token and the initial
balance is `"0"`.

```graphql
mutation CreateAccount {
  createAccount(input: { type: SAVINGS, currency: DOP }) {
    id
    status
    balance
  }
}

query ListAccounts {
  accounts { id accountNumber currency balance }
}

query AccountDetails($id: ID!) {
  account(id: $id) { id accountNumber status currency balance }
}
```

### Ledger

All ledger operations use the same Bearer token. Submit credits and debits
through `registerTransaction` with `type: CREDIT` or `DEBIT`. Use one fresh UUID
as `idempotencyKey` per logical operation; retry with that same key and identical
data. Reusing a key for different data is an error.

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

Mutation input example: `{"accountId":"<account UUID>","type":"CREDIT","currency":"DOP","amount":"140000","description":"Deposit","idempotencyKey":"<new UUID>"}`.
For transaction queries, `input` accepts `accountId`, optional `type`,
ISO 8601 `from`/`to`, and `page`/`limit` (defaults 1/20, maximum limit 100).

### GraphQL Errors

Inspect `errors[].extensions.code` even if HTTP status is 200. An absent or
invalid token is `UNAUTHENTICATED`, invalid input is `BAD_USER_INPUT` and an
absent or foreign account is `ACCOUNT_NOT_FOUND`. Ledger errors include
`INSUFFICIENT_FUNDS`, `INVALID_TRANSACTION_AMOUNT`, `CURRENCY_MISMATCH`,
`INVALID_ACCOUNT_STATUS`, `IDEMPOTENCY_CONFLICT`, `INVALID_PAGINATION` and
`INVALID_TRANSACTION_FILTER`. `FORBIDDEN` indicates explicit policy denial.
Unexpected errors return a generic `INTERNAL_SERVER_ERROR`, without stack
traces, database errors or internal exception metadata.

### Redis Cache

Redis caches only the first unfiltered transaction page at the default page
size. It never caches authorization, current balances, summaries or write
decisions. PostgreSQL checks ownership first and provides the confirmed
append count. The Redis key includes the database namespace, owner, account
and count; a committed append makes older keys unreachable, and a concurrent
append during a fill prevents a write under the older version. Keys expire
automatically. Redis errors, malformed cache data and command deadlines fall
back to PostgreSQL.

Set `REDIS_CACHE_TTL_SECONDS=0` to disable caching (also disabled by default
in tests). Keep the Redis service on a private trusted network. This optimization
adds one indexed PostgreSQL count on a cache hit; it is not intended to
replace PostgreSQL or accelerate arbitrary filters.

### REST and Swagger

`GET /health` returns `{"status":"ok"}` for HTTP liveness. It does not assert
database or Redis readiness. In development, Swagger UI is available at
`/docs`, with OpenAPI JSON at `/docs-json`. Swagger documents the REST routes
only; use the generated SDL and GraphiQL for GraphQL. Neither interactive
interface is enabled in production.

## Security and Architecture

See the [backend review](docs/backend-review.md) for architecture, financial
invariants, deployment controls and known limits. Set
`CORS_ALLOWED_ORIGINS` to a comma-separated list of exact browser origins,
or leave it empty. Keep database and Redis endpoints private.

The GraphQL API rejects bodies above 64 KiB, bounds document size, nesting
and operation cost, and permits at most 10 login attempts per observed peer
IP per minute per process. These controls do not replace edge TLS or
coordinated rate limiting for a multi-instance deployment.
