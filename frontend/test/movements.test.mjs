import assert from 'node:assert/strict';
import { test } from 'node:test';

import { createGraphqlClient } from '../src/core/graphql/client.ts';
import { createMovementAttempt, minorUnits, registerMovement } from '../src/features/ledger/movements.ts';

test('Convierte importes positivos a unidades menores sin redondear ni desbordar', () => {
  assert.equal(minorUnits('1'), '100');
  assert.equal(minorUnits('12,34'), '1234');
  assert.equal(minorUnits('9007199254740993.01'), '900719925474099301');
  assert.equal(minorUnits('92233720368547758.07'), '9223372036854775807');
  for (const value of ['0', '-1', '1.001', '1e3', '1,000.00', '92233720368547758.08']) {
    assert.equal(minorUnits(value), null, value);
  }
});

test('Reintenta la mutación con la misma clave y los mismos datos', async () => {
  const input = createMovementAttempt({
    accountId: 'account', currency: 'DOP', type: 'DEBIT', amount: '12.34', description: '  Invoice  ',
  }, () => '00000000-0000-4000-8000-000000000001');
  assert.deepEqual(input, {
    accountId: 'account', currency: 'DOP', type: 'DEBIT', amount: '1234',
    description: 'Invoice', idempotencyKey: '00000000-0000-4000-8000-000000000001',
  });
  let calls = 0;
  const client = createGraphqlClient('https://example.test/graphql', async (_url, options) => {
    calls += 1;
    const body = JSON.parse(options.body);
    assert.equal(body.operationName, 'RegisterMovement');
    assert.equal(new Headers(options.headers).get('authorization'), 'Bearer session');
    assert.deepEqual(body.variables, { input });
    if (calls === 1) throw new Error('Respuesta no recibida');
    return Response.json({ data: { registerTransaction: { id: 'movement', balanceAfter: '766' } } });
  }, 'session');

  try {
    await assert.rejects(client.mutate({ ...registerMovement, variables: { input } }));
    const result = await client.mutate({ ...registerMovement, variables: { input } });
    assert.equal(result.data.registerTransaction.balanceAfter, '766');
    assert.equal(calls, 2);
    assert.deepEqual(client.cache.extract(), {});
  } finally {
    client.stop();
  }
});
