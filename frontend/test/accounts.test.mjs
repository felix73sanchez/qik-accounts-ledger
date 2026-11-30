import assert from 'node:assert/strict';
import { test } from 'node:test';

import { accountDetailsQuery, accountsQuery } from '../src/features/accounts/accounts-query.ts';
import { createGraphqlClient } from '../src/core/graphql/client.ts';
import { formatMoney } from '../src/shared/utils/format-money.ts';

test('Lista las cuentas de la sesión y conserva la precisión del saldo', async () => {
  const account = {
    id: 'account-1', accountNumber: '12345', currency: 'DOP',
    balance: '900719925474099301', type: 'SAVINGS', status: 'ACTIVE',
  };
  const requests = [];
  const client = createGraphqlClient('https://example.test/graphql', async (_url, options) => {
    requests.push({
      body: JSON.parse(options.body),
      authorization: new Headers(options.headers).get('authorization'),
    });
    return Response.json({ data: { accounts: [account] } });
  }, 'session');

  try {
    const { data } = await client.query({ query: accountsQuery });
    assert.deepEqual(data?.accounts, [account]);
    assert.equal(requests.length, 1);
    assert.equal(requests[0].body.operationName, 'ListAccounts');
    assert.equal(requests[0].authorization, 'Bearer session');
    assert.deepEqual(requests[0].body.variables, {});
    assert.equal(formatMoney(data.accounts[0].balance, data.accounts[0].currency), 'RD$ 9,007,199,254,740,993.01');
  } finally {
    client.stop();
  }
});

test('Consulta el detalle con el ID de la ruta y conserva el saldo como cadena', async () => {
  const account = {
    id: 'account-1', accountNumber: '12345', currency: 'USD', balance: '900719925474099301',
    type: 'SAVINGS', status: 'ACTIVE', createdAt: '2026-11-30T00:00:00.000Z',
  };
  const client = createGraphqlClient('https://example.test/graphql', async (_url, options) => {
    const body = JSON.parse(options.body);
    assert.equal(body.operationName, 'AccountDetails');
    assert.deepEqual(body.variables, { id: account.id });
    assert.equal(new Headers(options.headers).get('authorization'), 'Bearer session');
    return Response.json({ data: { account } });
  }, 'session');

  try {
    const { data } = await client.query({ query: accountDetailsQuery, variables: { id: account.id } });
    assert.deepEqual(data?.account, account);
    assert.equal(formatMoney(data.account.balance, data.account.currency), 'US$ 9,007,199,254,740,993.01');
  } finally {
    client.stop();
  }
});
