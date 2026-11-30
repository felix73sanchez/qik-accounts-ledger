import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createRequire } from 'node:module';
import { test } from 'node:test';

import { createGraphqlClient, healthQuery, loginMutation } from '../../src/core/graphql/client.ts';
import { accountDetailsQuery, accountsQuery, createAccountMutation } from '../../src/features/accounts/accounts-query.ts';
import { balanceSummaryQuery } from '../../src/features/ledger/balance-summary.ts';
import { historyFilters, historyQuery } from '../../src/features/ledger/history.ts';
import { createMovementAttempt, registerMovement } from '../../src/features/ledger/movements.ts';

const fromBackend = createRequire(new URL('../../../backend/package.json', import.meta.url));
const { ConfigService } = fromBackend('@nestjs/config');
const { NestFactory } = fromBackend('@nestjs/core');
const { DataSource, In } = fromBackend('typeorm');

// Solo permite datos de prueba locales, incluso con variables heredadas.
Object.assign(process.env, {
  NODE_ENV: 'test',
  DB_HOST: '127.0.0.1',
  DB_NAME: 'qik_ledger_test',
  REDIS_HOST: '127.0.0.1',
});

const { AppModule } = await import('../../../backend/dist/app.module.js');
const { configureApplication } = await import('../../../backend/dist/configure-application.js');
const { UserOrmEntity } = await import(
  '../../../backend/dist/users/infrastructure/persistence/entities/user.orm-entity.js'
);
const { AccountOrmEntity } = await import(
  '../../../backend/dist/accounts/infrastructure/persistence/entities/account.orm-entity.js'
);
const { TransactionOrmEntity } = await import(
  '../../../backend/dist/ledger/infrastructure/persistence/entities/transaction.orm-entity.js'
);
const { Argon2PasswordHasher } = await import(
  '../../../backend/dist/auth/infrastructure/security/argon2-password-hasher.js'
);

test('Integra inicio de sesión, cuentas, movimientos, historial y resumen mediante HTTP', { timeout: 45_000 }, async (t) => {
  const app = await NestFactory.create(AppModule, { logger: false, abortOnError: false });
  const clients = [];
  const userIds = [randomUUID(), randomUUID()];
  let fixtures;
  let createdUsers = false;
  t.after(async () => {
    for (const client of clients) client.stop();
    try {
      if (fixtures && createdUsers) {
        const accounts = await fixtures.getRepository(AccountOrmEntity).findBy({ userId: In(userIds) });
        if (accounts.length) {
          await fixtures.getRepository(TransactionOrmEntity).delete({ accountId: In(accounts.map(({ id }) => id)) });
          await fixtures.getRepository(AccountOrmEntity).delete({ userId: In(userIds) });
        }
        await fixtures.getRepository(UserOrmEntity).delete({ id: In(userIds) });
      }
    } finally {
      await app.close();
    }
  });

  configureApplication(app, app.get(ConfigService));
  const database = app.get(DataSource);
  assert.equal(database.options.database, 'qik_ledger_test');
  assert.equal(database.options.host, '127.0.0.1');
  fixtures = database;
  await app.listen(0, '127.0.0.1');

  const password = `Integration fixture ${randomUUID()}`;
  const emailFor = (id) => `${id}@example.test`;
  const passwordHash = await new Argon2PasswordHasher().hash(password);
  await fixtures.getRepository(UserOrmEntity).insert(userIds.map((id) => ({
    id, email: emailFor(id), passwordHash, createdAt: new Date(),
  })));
  createdUsers = true;

  const uri = `${await app.getUrl()}/graphql`;
  const anonymous = createGraphqlClient(uri);
  clients.push(anonymous);
  assert.deepEqual((await anonymous.query(healthQuery)).data, { health: 'OK' });
  const accountList = { query: accountsQuery, fetchPolicy: 'network-only' };
  await assert.rejects(anonymous.query(accountList));

  async function signIn(id) {
    const { data } = await anonymous.mutate({
      ...loginMutation, variables: { input: { email: emailFor(id), password } },
    });
    const token = data?.login.accessToken;
    assert.ok(token);
    const client = createGraphqlClient(uri, undefined, token);
    clients.push(client);
    return client;
  }

  const owner = await signIn(userIds[0]);
  const other = await signIn(userIds[1]);
  const { data: created } = await owner.mutate({
    mutation: createAccountMutation, variables: { input: { type: 'SAVINGS', currency: 'USD' } },
  });
  const account = created?.createAccount;
  assert.ok(account);
  assert.equal(account.balance, '0');
  assert.deepEqual((await owner.query(accountList)).data?.accounts.map(({ id }) => id), [account.id]);
  assert.deepEqual((await other.query(accountList)).data?.accounts, []);

  const detail = { query: accountDetailsQuery, variables: { id: account.id }, fetchPolicy: 'network-only' };
  await assert.rejects(other.query(detail));

  function send(type, amount) {
    const input = createMovementAttempt({
      accountId: account.id, type, amount, currency: 'USD', description: 'Integration fixture',
    }, randomUUID);
    assert.ok(input);
    return () => owner.mutate({ ...registerMovement, variables: { input } });
  }

  const credit = send('CREDIT', '25.50');
  const first = (await credit()).data?.registerTransaction;
  assert.equal(first?.balanceAfter, '2550');
  assert.deepEqual((await credit()).data?.registerTransaction, first);
  assert.equal((await send('DEBIT', '10.25')()).data?.registerTransaction.balanceAfter, '1525');
  await assert.rejects(send('DEBIT', '20')(), (error) =>
    error.errors?.some(({ extensions }) => extensions?.code === 'INSUFFICIENT_FUNDS'));

  const history = await owner.query({
    query: historyQuery,
    variables: { input: { accountId: account.id, page: 1, limit: 20, ...historyFilters('DEBIT', '', '') } },
  });
  assert.equal(history.data?.transactions.total, 1);
  assert.equal(history.data?.transactions.items[0]?.amount, '1025');
  const summary = await owner.query({ query: balanceSummaryQuery, variables: { accountId: account.id } });
  assert.equal(summary.data?.balanceSummary.balance, '1525');
  assert.equal(summary.data?.balanceSummary.totalCredits, '2550');
  assert.equal(summary.data?.balanceSummary.totalDebits, '1025');
  assert.equal((await owner.query(detail)).data?.account.balance, '1525');
  assert.equal(await fixtures.getRepository(TransactionOrmEntity).countBy({ accountId: account.id }), 2);
});
