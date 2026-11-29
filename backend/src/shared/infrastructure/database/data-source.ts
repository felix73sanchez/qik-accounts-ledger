import 'reflect-metadata';

import { DataSource } from 'typeorm';
import { config } from 'dotenv';
import { resolve, join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

import { createDatabaseOptions } from './database.config.js';
import { AccountOrmEntity } from '../../../accounts/infrastructure/persistence/entities/account.orm-entity.js';
import { TransactionOrmEntity } from '../../../ledger/infrastructure/persistence/entities/transaction.orm-entity.js';
import { UserOrmEntity } from '../../../users/infrastructure/persistence/entities/user.orm-entity.js';

// Obtiene el directorio del módulo actual en ESM.
const currentDir = dirname(fileURLToPath(import.meta.url));

// Carga las variables de entorno desde la raíz del repositorio.
config({
  path: resolve(process.cwd(), '../.env'),
});

// Obtiene una variable de entorno obligatoria.
function getRequiredEnv(key: string): string {
  const value = process.env[key];

  if (!value) {
    throw new Error(
      `La variable de entorno ${key} es obligatoria`,
    );
  }

  return value;
}

export const AppDataSource = new DataSource({
  ...createDatabaseOptions({
    host: getRequiredEnv('DB_HOST'),
    port: Number(getRequiredEnv('DB_PORT')),
    database: getRequiredEnv('DB_NAME'),
    username: getRequiredEnv('DB_USER'),
    password: getRequiredEnv('DB_PASSWORD'),
  }),

  entities: [
    UserOrmEntity,
    AccountOrmEntity,
    TransactionOrmEntity,
  ],

  migrations: [
    join(currentDir, 'migrations', '*{.ts,.js}'),
  ],
});