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
