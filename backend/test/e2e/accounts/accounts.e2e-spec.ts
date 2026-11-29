import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import { ValidationPipe, type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { DataSource, In } from 'typeorm';

import { AccountStatus } from '../../../src/accounts/domain/enums/account-status.enum.js';
import { AccountType } from '../../../src/accounts/domain/enums/account-type.enum.js';
import { Currency } from '../../../src/shared/domain/enums/currency.enum.js';
import { AppModule } from '../../../src/app.module.js';
import { AccountOrmEntity } from '../../../src/accounts/infrastructure/persistence/entities/account.orm-entity.js';
import {
  TOKEN_SERVICE,
  type TokenService,
} from '../../../src/auth/application/ports/token-service.port.js';
import { UserOrmEntity } from '../../../src/users/infrastructure/persistence/entities/user.orm-entity.js';
import { createTestDataSource } from '../../integration/setup/test-data-source.js';

describe('Cuentas GraphQL con PostgreSQL', () => {
  const owner = randomUUID();
  const other = randomUUID();
  let app: INestApplication;
  let dataSource: DataSource | undefined;
  let ownerToken: string;
  let otherToken: string;
  const savedEnv = {
    DB_HOST: process.env.DB_HOST,
    DB_NAME: process.env.DB_NAME,
    NODE_ENV: process.env.NODE_ENV,
  };

  beforeAll(async () => {
    process.env.DB_HOST = '127.0.0.1';
    process.env.DB_NAME = 'qik_ledger_test';
    process.env.NODE_ENV = 'test';

    const migrationSource = createTestDataSource();
    await migrationSource.initialize();
    try {
      await migrationSource.runMigrations();
    } finally {
      await migrationSource.destroy();
    }

    const module = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = module.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        transform: true,
        whitelist: true,
        forbidNonWhitelisted: true,
      }),
    );
    await app.init();

    dataSource = app.get<DataSource>(DataSource);
    if (dataSource.options.database !== 'qik_ledger_test') {
      throw new Error('La suite requiere la base de datos qik_ledger_test');
    }
    await dataSource.getRepository(UserOrmEntity).insert(
      [owner, other].map((id) => ({
        id,
        email: `${id}@example.com`,
        passwordHash: 'fixture-no-login',
        createdAt: new Date(),
      })),
    );
    const tokens = app.get<TokenService>(TOKEN_SERVICE);
    [ownerToken, otherToken] = await Promise.all([
      tokens.generateAccessToken(owner),
      tokens.generateAccessToken(other),
    ]);
  });

  afterAll(async () => {
    try {
      if (dataSource?.options.database === 'qik_ledger_test') {
        await dataSource
          .getRepository(AccountOrmEntity)
          .delete({ userId: In([owner, other]) });
        await dataSource
          .getRepository(UserOrmEntity)
          .delete({ id: In([owner, other]) });
      }
    } finally {
      await app?.close();
      for (const [key, value] of Object.entries(savedEnv)) {
        if (value === undefined) delete process.env[key];
        else process.env[key] = value;
      }
    }
  });

  function graphql(
    query: string,
    token?: string,
    variables?: Record<string, string>,
  ) {
    const call = request(app.getHttpServer())
      .post('/graphql')
      .send({ query, variables });
    return token ? call.set('Authorization', `Bearer ${token}`) : call;
  }

  it('crea una cuenta con saldo cero y lista únicamente las cuentas del titular', async () => {
    const mutation =
      'mutation { createAccount(input: { type: SAVINGS, currency: DOP }) { id balance status } }';
    const { body } = await graphql(mutation, ownerToken).expect(200);
    expect(body).toEqual({
      data: {
        createAccount: {
          id: expect.any(String),
          balance: '0',
          status: 'ACTIVE',
        },
      },
    });
    await graphql('{ accounts { id balance } }', otherToken)
      .expect(200)
      .expect({ data: { accounts: [] } });
    const listing = await graphql(
      '{ accounts { id balance } }',
      ownerToken,
    ).expect(200);
    expect(listing.body.data.accounts).toContainEqual({
      id: body.data.createAccount.id,
      balance: '0',
    });
  });

  it('no distingue una cuenta inexistente de una ajena y conserva la precisión del saldo al consultar', async () => {
    const id = randomUUID();
    await dataSource?.getRepository(AccountOrmEntity).insert({
      id,
      userId: owner,
      accountNumber: id.replaceAll('-', '').slice(0, 20),
      type: AccountType.SAVINGS,
      currency: Currency.DOP,
      status: AccountStatus.ACTIVE,
      balance: '9007199254740993',
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    const query = 'query ($id: ID!) { account(id: $id) { id balance } }';
    await graphql(query, ownerToken, { id })
      .expect(200)
      .expect({ data: { account: { id, balance: '9007199254740993' } } });
    const foreign = await graphql(query, otherToken, { id }).expect(200);
    const missing = await graphql(query, otherToken, {
      id: randomUUID(),
    }).expect(200);
    expect(foreign.body).toMatchObject({
      data: null,
      errors: [{ message: 'La cuenta bancaria no existe' }],
    });
    expect(missing.body.errors[0].message).toBe(foreign.body.errors[0].message);
  });

  it('rechaza operaciones sin autenticación y un identificador mal formado', async () => {
    const unauthenticated = await graphql('{ accounts { id } }').expect(200);
    expect(unauthenticated.body).toMatchObject({
      data: null,
      errors: [{ message: 'Credenciales de acceso inválidas' }],
    });
    const invalid = await graphql(
      '{ account(id: "not-a-uuid") { id } }',
      ownerToken,
    ).expect(200);
    expect(invalid.body).toMatchObject({
      data: null,
      errors: [{ message: 'El identificador de la cuenta no es válido' }],
    });
  });
});
