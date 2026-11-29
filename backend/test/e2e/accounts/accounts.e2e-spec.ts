import { randomUUID } from 'node:crypto';
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
} from '@jest/globals';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { DataSource, In } from 'typeorm';

import { AccountStatus } from '../../../src/accounts/domain/enums/account-status.enum.js';
import { AccountType } from '../../../src/accounts/domain/enums/account-type.enum.js';
import { Currency } from '../../../src/shared/domain/enums/currency.enum.js';
import { configureApplication } from '../../../src/configure-application.js';
import { Argon2PasswordHasher } from '../../../src/auth/infrastructure/security/argon2-password-hasher.js';
import { AppModule } from '../../../src/app.module.js';
import { TransactionOrmEntity } from '../../../src/ledger/infrastructure/persistence/entities/transaction.orm-entity.js';
import { AccountOrmEntity } from '../../../src/accounts/infrastructure/persistence/entities/account.orm-entity.js';
import {
  TOKEN_SERVICE,
  type TokenService,
} from '../../../src/auth/application/ports/token-service.port.js';
import { UserOrmEntity } from '../../../src/users/infrastructure/persistence/entities/user.orm-entity.js';
import { createTestDataSource } from '../../integration/setup/test-data-source.js';

describe('Flujos financieros GraphQL con PostgreSQL', () => {
  let owner: string;
  let other: string;
  const fixturePassword = 'Password of an isolated test fixture!';
  let passwordHash: string;
  let app: NestExpressApplication;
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
    app = module.createNestApplication<NestExpressApplication>();
    configureApplication(app, app.get(ConfigService));
    await app.init();

    dataSource = app.get<DataSource>(DataSource);
    if (dataSource.options.database !== 'qik_ledger_test') {
      throw new Error('La suite requiere la base de datos qik_ledger_test');
    }
    passwordHash = await new Argon2PasswordHasher().hash(fixturePassword);
  });

  beforeEach(async () => {
    const fixtures = app.get<DataSource>(DataSource);
    owner = randomUUID();
    other = randomUUID();
    await fixtures.getRepository(UserOrmEntity).insert(
      [owner, other].map((id) => ({
        id,
        email: `${id}@example.com`,
        passwordHash,
        createdAt: new Date(),
      })),
    );
    const tokens = app.get<TokenService>(TOKEN_SERVICE);
    [ownerToken, otherToken] = await Promise.all([
      tokens.generateAccessToken(owner),
      tokens.generateAccessToken(other),
    ]);
  });

  afterEach(async () => {
    if (owner && other && dataSource?.options.database === 'qik_ledger_test') {
      const accounts = dataSource.getRepository(AccountOrmEntity);
      const fixtures = await accounts.findBy({ userId: In([owner, other]) });
      if (fixtures.length) {
        await dataSource
          .getRepository(TransactionOrmEntity)
          .delete({ accountId: In(fixtures.map(({ id }) => id)) });
        await accounts.delete({ userId: In([owner, other]) });
      }
      await dataSource
        .getRepository(UserOrmEntity)
        .delete({ id: In([owner, other]) });
    }
  });

  afterAll(async () => {
    try {
      await app?.close();
    } finally {
      for (const [key, value] of Object.entries(savedEnv)) {
        if (value === undefined) delete process.env[key];
        else process.env[key] = value;
      }
    }
  });

  function graphql(
    query: string,
    token?: string,
    variables?: Record<string, unknown>,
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
      errors: [
        {
          message: 'La cuenta bancaria no existe',
          extensions: { code: 'ACCOUNT_NOT_FOUND' },
        },
      ],
    });
    expect(missing.body.errors[0].message).toBe(foreign.body.errors[0].message);
  });

  it('rechaza operaciones sin autenticación y un identificador mal formado', async () => {
    const unauthenticated = await graphql('{ accounts { id } }').expect(200);
    expect(unauthenticated.body).toMatchObject({
      data: null,
      errors: [
        {
          message: 'Credenciales de acceso inválidas',
          extensions: { code: 'UNAUTHENTICATED' },
        },
      ],
    });
    const invalid = await graphql(
      '{ account(id: "not-a-uuid") { id } }',
      ownerToken,
    ).expect(200);
    expect(invalid.body).toMatchObject({
      data: null,
      errors: [
        {
          message: 'El identificador de la cuenta no es válido',
          extensions: { code: 'BAD_USER_INPUT' },
        },
      ],
    });
  });

  async function newLedgerAccount(): Promise<string> {
    const result = await graphql(
      'mutation { createAccount(input: { type: SAVINGS, currency: DOP }) { id } }',
      ownerToken,
    ).expect(200);
    expect(result.body.errors).toBeUndefined();
    const id: unknown = result.body.data.createAccount.id;
    if (typeof id !== 'string')
      throw new Error('No se generó el identificador de prueba');
    return id;
  }

  const movement =
    'mutation ($input: RegisterTransactionInput!) { registerTransaction(input: $input) { id amount balanceAfter } }';
  const summaryQuery =
    'query ($id: ID!) { balanceSummary(accountId: $id) { balance totalCredits totalDebits } }';
  function register(
    accountId: string,
    type: string,
    amount: string,
    idempotencyKey = randomUUID(),
    currency = 'DOP',
    token = ownerToken,
  ) {
    return graphql(movement, token, {
      input: {
        accountId,
        type,
        amount,
        idempotencyKey,
        currency,
        description: 'Movimiento',
      },
    });
  }

  it('mantiene precisión, filtros, paginación y resumen tras créditos y débitos', async () => {
    const id = await newLedgerAccount();
    const credit = await register(id, 'CREDIT', '9007199254740993').expect(200);
    expect(credit.body.data?.registerTransaction).toMatchObject({
      amount: '9007199254740993',
      balanceAfter: '9007199254740993',
    });
    const debit = await register(id, 'DEBIT', '3').expect(200);
    expect(debit.body.data?.registerTransaction).toMatchObject({
      amount: '3',
      balanceAfter: '9007199254740990',
    });
    const query =
      'query ($input: ListTransactionsInput!) { transactions(input: $input) { items { type amount } total totalPages } }';
    await graphql(query, ownerToken, {
      input: {
        accountId: id,
        type: 'DEBIT',
        from: '2000-01-01T00:00:00.000Z',
        to: '2100-01-01T00:00:00.000Z',
        page: 1,
        limit: 1,
      },
    })
      .expect(200)
      .expect({
        data: {
          transactions: {
            items: [{ type: 'DEBIT', amount: '3' }],
            total: 1,
            totalPages: 1,
          },
        },
      });
    await graphql(summaryQuery, ownerToken, { id })
      .expect(200)
      .expect({
        data: {
          balanceSummary: {
            balance: '9007199254740990',
            totalCredits: '9007199254740993',
            totalDebits: '3',
          },
        },
      });
  });

  it('aplica una sola vez solicitudes concurrentes y rechaza un conflicto', async () => {
    const id = await newLedgerAccount();
    const key = randomUUID();
    const [first, second] = await Promise.all([
      register(id, 'CREDIT', '10', key).expect(200),
      register(id, 'CREDIT', '10', key).expect(200),
    ]);
    expect(first.body.data?.registerTransaction).toMatchObject({
      id: expect.any(String),
      amount: '10',
      balanceAfter: '10',
    });
    expect(second.body).toEqual(first.body);
    expect(
      (await register(id, 'CREDIT', '20', key).expect(200)).body,
    ).toMatchObject({
      data: null,
      errors: [{ extensions: { code: 'IDEMPOTENCY_CONFLICT' } }],
    });
    await graphql(summaryQuery, ownerToken, { id })
      .expect(200)
      .expect({
        data: {
          balanceSummary: {
            balance: '10',
            totalCredits: '10',
            totalDebits: '0',
          },
        },
      });
  });

  it('preserva el saldo al rechazar fondos insuficientes, otra moneda y operaciones ajenas', async () => {
    const id = await newLedgerAccount();
    const responses = await Promise.all([
      register(id, 'DEBIT', '1').expect(200),
      register(id, 'CREDIT', '1', randomUUID(), 'USD').expect(200),
      register(id, 'CREDIT', '1', randomUUID(), 'DOP', otherToken).expect(200),
    ]);
    const codes = [
      'INSUFFICIENT_FUNDS',
      'CURRENCY_MISMATCH',
      'ACCOUNT_NOT_FOUND',
    ];
    for (const [index, response] of responses.entries()) {
      expect(response.body).toMatchObject({
        data: null,
        errors: [{ extensions: { code: codes[index] } }],
      });
    }
    await graphql(summaryQuery, ownerToken, { id })
      .expect(200)
      .expect({
        data: {
          balanceSummary: { balance: '0', totalCredits: '0', totalDebits: '0' },
        },
      });
  });

  it('rechaza el desbordamiento del saldo sin bloquear agregados históricos mayores', async () => {
    const id = await newLedgerAccount();
    const max = '9223372036854775807';
    const credit = await register(id, 'CREDIT', max).expect(200);
    expect(credit.body.data?.registerTransaction).toMatchObject({
      amount: max,
      balanceAfter: max,
    });
    expect((await register(id, 'CREDIT', '1').expect(200)).body).toMatchObject({
      data: null,
      errors: [{ extensions: { code: 'INVALID_TRANSACTION_AMOUNT' } }],
    });
    expect(
      (await register(id, 'DEBIT', max).expect(200)).body.data
        ?.registerTransaction,
    ).toMatchObject({ balanceAfter: '0' });
    expect(
      (await register(id, 'CREDIT', max).expect(200)).body.data
        ?.registerTransaction,
    ).toMatchObject({ balanceAfter: max });
    await graphql(summaryQuery, ownerToken, { id })
      .expect(200)
      .expect({
        data: {
          balanceSummary: {
            balance: max,
            totalCredits: '18446744073709551614',
            totalDebits: max,
          },
        },
      });
  });

  it('autentica un usuario persistido y rechaza credenciales incorrectas', async () => {
    const login =
      'mutation ($input: LoginInput!) { login(input: $input) { accessToken tokenType } }';
    const email = `${owner}@example.com`;
    const result = await graphql(login, undefined, {
      input: { email, password: fixturePassword },
    }).expect(200);
    expect(result.body).toEqual({
      data: { login: { accessToken: expect.any(String), tokenType: 'Bearer' } },
    });
    await graphql('{ accounts { id } }', result.body.data.login.accessToken)
      .expect(200)
      .expect({ data: { accounts: [] } });
    const invalid = await graphql(login, undefined, {
      input: { email, password: 'wrong-password' },
    }).expect(200);
    const missing = await graphql(login, undefined, {
      input: { email: 'missing@example.com', password: 'wrong-password' },
    }).expect(200);
    expect(invalid.body).toMatchObject({
      data: null,
      errors: [{ extensions: { code: 'UNAUTHENTICATED' } }],
    });
    expect(missing.body).toEqual(invalid.body);
  });

  it('rechaza tokens inválidos y expirados en la aplicación real', async () => {
    const jwt = app.get(JwtService);
    const expired = await jwt.signAsync({ sub: owner }, { expiresIn: -1 });
    for (const token of ['not-a-token', expired]) {
      const { body } = await graphql('{ accounts { id } }', token).expect(200);
      expect(body).toMatchObject({
        data: null,
        errors: [{ extensions: { code: 'UNAUTHENTICATED' } }],
      });
    }
  });

  it('evita dos débitos simultáneos sobre los mismos fondos', async () => {
    const id = await newLedgerAccount();
    const deposit = await register(id, 'CREDIT', '10').expect(200);
    expect(deposit.body.data?.registerTransaction.balanceAfter).toBe('10');
    const responses = await Promise.all([
      register(id, 'DEBIT', '8').expect(200),
      register(id, 'DEBIT', '8').expect(200),
    ]);
    expect(
      responses.filter(
        ({ body }) => body.data?.registerTransaction?.balanceAfter === '2',
      ),
    ).toHaveLength(1);
    expect(
      responses.filter(
        ({ body }) =>
          body.errors?.[0]?.extensions?.code === 'INSUFFICIENT_FUNDS',
      ),
    ).toHaveLength(1);
    await graphql(summaryQuery, ownerToken, { id })
      .expect(200)
      .expect({
        data: {
          balanceSummary: {
            balance: '2',
            totalCredits: '10',
            totalDebits: '8',
          },
        },
      });
    expect(
      await app
        .get<DataSource>(DataSource)
        .getRepository(TransactionOrmEntity)
        .countBy({ accountId: id }),
    ).toBe(2);
    const rows = await app
      .get<DataSource>(DataSource)
      .query<{ stored: string; net: string }[]>(
        `SELECT a.balance::text AS stored,
        SUM(CASE WHEN t.type = 'CREDIT' THEN t.amount ELSE -t.amount END)::text AS net
        FROM accounts a JOIN transactions t ON t.account_id = a.id
        WHERE a.id = $1 GROUP BY a.balance`,
        [id],
      );
    expect(rows).toEqual([{ stored: '2', net: '2' }]);
  });

  it('devuelve el mismo movimiento en reintentos secuenciales y rechaza importes inválidos', async () => {
    const id = await newLedgerAccount();
    const key = randomUUID();
    const first = await register(id, 'CREDIT', '12', key).expect(200);
    expect(first.body.data?.registerTransaction.balanceAfter).toBe('12');
    await register(id, 'CREDIT', '12', key).expect(200).expect(first.body);
    const invalid = await register(id, 'CREDIT', '1e3').expect(200);
    expect(invalid.body).toMatchObject({
      data: null,
      errors: [{ extensions: { code: 'BAD_USER_INPUT' } }],
    });
    await graphql(summaryQuery, ownerToken, { id })
      .expect(200)
      .expect({
        data: {
          balanceSummary: {
            balance: '12',
            totalCredits: '12',
            totalDebits: '0',
          },
        },
      });
  });
});
