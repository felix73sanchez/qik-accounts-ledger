import 'reflect-metadata';
import { DataSource } from 'typeorm';
import { config } from 'dotenv';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readdirSync } from 'node:fs';
import { createDatabaseOptions } from '../../../src/shared/infrastructure/database/database.config.js';
import { UserOrmEntity } from '../../../src/users/infrastructure/persistence/entities/user.orm-entity.js';
import { AccountOrmEntity } from '../../../src/accounts/infrastructure/persistence/entities/account.orm-entity.js';
import { TransactionOrmEntity } from '../../../src/ledger/infrastructure/persistence/entities/transaction.orm-entity.js';

config({
  path: resolve(process.cwd(), '../.env'),
  quiet: true,
});

const currentDir = dirname(
  fileURLToPath(import.meta.url),
);

const migrationsDir = resolve(
  currentDir,
  '../../../src/shared/infrastructure/database/migrations',
);

function getRequiredEnv(key: string): string {
  const value = process.env[key];

  if (!value) {
    throw new Error(
      `La variable de entorno ${key} es obligatoria`,
    );
  }

  return value;
}

// Localiza los archivos de migración existentes.
const migrationFiles = readdirSync(migrationsDir)
  .filter((file) => /^\d+-.+\.ts$/.test(file))
  .sort();

// Carga las migraciones mediante el resolvedor ESM de Jest.
const migrations = (
  await Promise.all(
    migrationFiles.map(async (file) => {
      const modulePath =
        `../../../src/shared/infrastructure/database/migrations/${file.replace(/\.ts$/, '.js')}`;

      const migrationModule: Record<string, unknown> =
        await import(modulePath);

      return Object.values(migrationModule).filter(
        (value): value is Function =>
          typeof value === 'function' &&
          typeof value.prototype?.up === 'function' &&
          typeof value.prototype?.down === 'function',
      );
    }),
  )
).flat();

export function createTestDataSource(): DataSource {
  return new DataSource({
    ...createDatabaseOptions({
      host: getRequiredEnv('DB_HOST'),
      port: Number(getRequiredEnv('DB_PORT')),
      username: getRequiredEnv('DB_USER'),
      password: getRequiredEnv('DB_PASSWORD'),

      // Utiliza exclusivamente la base de datos de pruebas.
      database: 'qik_ledger_test',
    }),

    entities: [
      UserOrmEntity,
      AccountOrmEntity,
      TransactionOrmEntity,
    ],

    migrations,

    synchronize: false,
    logging: false,
  });
}