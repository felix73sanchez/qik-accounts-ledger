import assert from 'node:assert/strict';
import { test } from 'node:test';

import { createGraphqlClient, healthQuery } from '../src/core/graphql/client.ts';

const endpoint = 'http://localhost:3000/graphql';

test('Consulta health sin reutilizar una respuesta anterior ni enviar credenciales', async () => {
  const requests = [];
  const client = createGraphqlClient(endpoint, async (url, options) => {
    const body = JSON.parse(options.body);
    requests.push({ url, method: options.method, credentials: options.credentials, body });
    return Response.json({ data: { health: requests.length === 1 ? 'OK' : 'UNAVAILABLE' } });
  });

  try {
    assert.deepEqual((await client.query(healthQuery)).data, { health: 'OK' });
    assert.deepEqual((await client.query(healthQuery)).data, { health: 'UNAVAILABLE' });
    assert.equal(requests.length, 2);

    for (const { url, method, credentials, body } of requests) {
      assert.equal(url, endpoint);
      assert.equal(method, 'POST');
      assert.equal(credentials, 'omit');
      assert.equal(body.operationName, 'BackendHealth');
      assert.match(body.query, /\bhealth\b/);
    }
  } finally {
    client.stop();
  }
});
