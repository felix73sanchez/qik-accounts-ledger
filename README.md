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
- frontend: React Native application 

## Local Development

### Prerequisites

- Node.js
- npm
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

GraphiQL is available in the development environment.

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

Monetary values are represented internally using
bigint and minor currency units.

The GraphQL API represents monetary amounts as
strings to preserve integer precision.

For example, "140000" DOP represents RD$1,400.00.

### End-to-End Tests

    cd backend
    npm run test:e2e