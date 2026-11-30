import assert from 'node:assert/strict';
import { test } from 'node:test';

import { createGraphqlClient } from '../src/core/graphql/client.ts';
import { accountsQuery, createAccountMutation, addCreatedAccount } from '../src/features/accounts/accounts-query.ts';

test('Envía solo tipo y moneda e incorpora una sola vez la cuenta devuelta', async () => {
  const account = {
    __typename: 'Account', id: 'new-id', accountNumber: '123', balance: '0',
    type: 'CHECKING', currency: 'USD', status: 'ACTIVE',
  };
  let attempts = 0;
  const client = createGraphqlClient('https://example.test/graphql', async (_url, options) => {
    attempts += 1;
    assert.equal(new Headers(options.headers).get('authorization'), 'Bearer session');
    const request = JSON.parse(options.body);
    assert.equal(request.operationName, 'CreateAccount');
    assert.deepEqual(request.variables, { input: { type: 'CHECKING', currency: 'USD' } });
    return Response.json({ data: { createAccount: account } });
  }, 'session');

  try {
    client.cache.writeQuery({ query: accountsQuery, data: { accounts: [] } });
    const { data } = await client.mutate({
      mutation: createAccountMutation,
      variables: { input: { type: 'CHECKING', currency: 'USD' } },
      update(cache, result) {
        if (result.data) addCreatedAccount(cache, result.data.createAccount);
      },
    });
    assert.deepEqual(data?.createAccount, account);
    addCreatedAccount(client.cache, account);
    assert.deepEqual(client.cache.readQuery({ query: accountsQuery }), { accounts: [account] });
    assert.equal(attempts, 1);
  } finally {
    client.stop();
  }
});
