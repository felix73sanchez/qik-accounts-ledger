import assert from 'node:assert/strict';
import { test } from 'node:test';

import { gql } from '@apollo/client';

import { createSessionStore } from '../src/core/auth/session-store.ts';
import { createGraphqlClient, healthQuery, loginMutation } from '../src/core/graphql/client.ts';

test('Restaura y elimina el token en dispositivos; no lo persiste en web', async () => {
  const values = new Map();
  const native = createSessionStore({
    async read(key) { return values.get(key) ?? null; },
    async write(key, value) { values.set(key, value); },
    async remove(key) { values.delete(key); },
  });
  const web = createSessionStore();

  await native.save('native-session');
  assert.equal(await native.restore(), 'native-session');
  await native.clear();
  assert.equal(await native.restore(), null);

  await web.save('web-session');
  assert.equal(await web.restore(), null);
  await web.clear();
});

test('El login es anónimo y el token solo acompaña operaciones privadas', async () => {
  const seen = [];
  const fetcher = async (_url, options) => {
    const body = JSON.parse(options.body);
    seen.push([body, new Headers(options.headers).get('authorization')]);
    const data = body.operationName === 'SignIn'
      ? { login: { __typename: 'AuthPayload', accessToken: 'session', tokenType: 'Bearer' } }
      : body.operationName === 'BackendHealth' ? { health: 'OK' } : { accounts: [] };
    return Response.json({ data });
  };
  const uri = 'https://example.test/graphql';
  const anonymous = createGraphqlClient(uri, fetcher);
  const authenticated = createGraphqlClient(uri, fetcher, 'session');
  try {
    const input = { email: 'user@example.test', password: 'synthetic' };
    const result = await anonymous.mutate({ ...loginMutation, variables: { input } });
    assert.equal(result.data.login.accessToken, 'session');
    await authenticated.query(healthQuery);
    await authenticated.query({
      ...healthQuery,
      query: gql`query PrivateAccounts { accounts { id } }`,
      context: {},
    });
    assert.deepEqual(seen.map(([body, header]) => [body.operationName, header]), [
      ['SignIn', null],
      ['BackendHealth', null],
      ['PrivateAccounts', 'Bearer session'],
    ]);
    assert.deepEqual(seen[0][0].variables, { input });
    assert.deepEqual(anonymous.cache.extract(), {});
    assert.deepEqual(authenticated.cache.extract(), {});
  } finally {
    anonymous.stop();
    authenticated.stop();
  }
});

test('No reutiliza la caché de una sesión al cambiar de usuario o cerrar sesión', async () => {
  const requests = [];
  const fetcher = async (_url, options) => {
    const header = new Headers(options.headers).get('authorization');
    requests.push(header);
    return Response.json({ data: { accounts: [{ __typename: 'Account', id: header }] } });
  };
  const uri = 'https://example.test/graphql';
  const first = createGraphqlClient(uri, fetcher, 'first');
  const second = createGraphqlClient(uri, fetcher, 'second');
  const anonymous = createGraphqlClient(uri, fetcher);
  const query = gql`query Accounts { accounts { id } }`;

  try {
    assert.equal((await first.query({ query })).data.accounts[0].id, 'Bearer first');
    assert.deepEqual(second.cache.extract(), {});
    assert.deepEqual(anonymous.cache.extract(), {});
    assert.equal((await second.query({ query })).data.accounts[0].id, 'Bearer second');
    assert.deepEqual(requests, ['Bearer first', 'Bearer second']);
  } finally {
    first.stop();
    second.stop();
    anonymous.stop();
  }
});
