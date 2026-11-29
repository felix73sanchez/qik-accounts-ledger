import 'reflect-metadata';

import { DataSource } from 'typeorm';
import { config } from 'dotenv';
import { resolve } from 'node:path';

import { createDatabaseOptions } from '../../../src/shared/infrastructure/database/database.config.js';
import { AccountOrmEntity } from '../../../src/accounts/infrastructure/persistence/entities/account.orm-entity.js';
import { TransactionOrmEntity } from '../../../src/ledger/infrastructure/persistence/entities/transaction.orm-entity.js';
import { InitialSchema1795957034001 } from '../../../src/shared/infrastructure/database/migrations/1795957034001-InitialSchema.js';
import { AddUsers1795967715490 } from '../../../src/shared/infrastructure/database/migrations/1795967715490-AddUsers.js';
import { UserOrmEntity } from '../../../src/users/infrastructure/persistence/entities/user.orm-entity.js';

config({
  path: resolve(process.cwd(), '../.env'),
  quiet: true,
});

function getRequiredEnv(key: string): string {
  const value = process.env[key];

  if (!value) {
    throw new Error(
      `La variable de entorno ${key} es obligatoria`,
    );
  }

  return value;
}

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

    migrations: [
      InitialSchema1795957034001,
      AddUsers1795967715490
    ],

    synchronize: false,
    logging: false,
  });
}