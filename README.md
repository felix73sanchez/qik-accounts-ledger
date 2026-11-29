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