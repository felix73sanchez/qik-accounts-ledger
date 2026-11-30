import assert from 'node:assert/strict';
import { test } from 'node:test';

import { createGraphqlClient } from '../src/core/graphql/client.ts';
import { historyFilters, historyQuery } from '../src/features/ledger/history.ts';

test('Convierte fechas UTC inclusivas y rechaza rangos o días inválidos', () => {
  assert.deepEqual(historyFilters('DEBIT', '2024-02-29', '2024-02-29'), {
    type: 'DEBIT', from: '2024-02-29T00:00:00.000Z', to: '2024-02-29T23:59:59.999Z',
  });
  assert.deepEqual(historyFilters('ALL', '', ''), {});
  assert.equal(historyFilters('ALL', '2026-02-29', ''), null);
  assert.equal(historyFilters('CREDIT', '2026-11-30', '2026-11-29'), null);
});

test('Consulta una página filtrada sin cambiar la precisión de los importes', async () => {
  const input = { accountId: 'account', page: 2, limit: 20, ...historyFilters('CREDIT', '2026-11-30', '') };
  const page = { page: 2, totalPages: 2, total: 21, items: [{
    id: 'movement', amount: '900719925474099301', currency: 'DOP',
    description: 'Deposit', type: 'CREDIT', createdAt: '2026-11-30T05:00:00.000Z',
  }] };
  const client = createGraphqlClient('https://example.test/graphql', async (_url, options) => {
    const request = JSON.parse(options.body);
    assert.equal(new Headers(options.headers).get('authorization'), 'Bearer token');
    assert.equal(request.operationName, 'TransactionHistory');
    assert.deepEqual(request.variables, { input });
    return Response.json({ data: { transactions: page } });
  }, 'token');

  try {
    const result = await client.query({ query: historyQuery, variables: { input } });
    assert.deepEqual(result.data.transactions, page);
  } finally {
    client.stop();
  }
});
