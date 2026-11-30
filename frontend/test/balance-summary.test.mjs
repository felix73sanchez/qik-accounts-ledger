import assert from 'node:assert/strict';
import { test } from 'node:test';

import { createGraphqlClient } from '../src/core/graphql/client.ts';
import { balanceSummaryQuery } from '../src/features/ledger/balance-summary.ts';
import { formatMoney } from '../src/shared/utils/format-money.ts';

test('Obtiene el resumen del servidor y conserva totales por encima del rango seguro de number', async () => {
  const summary = {
    accountId: 'account', currency: 'USD', balance: '1500',
    totalCredits: '10000000000000001500', totalDebits: '10000000000000000000',
  };
  const client = createGraphqlClient('https://example.test/graphql', async (_url, options) => {
    const body = JSON.parse(options.body);
    assert.equal(body.operationName, 'FinancialBalanceSummary');
    assert.deepEqual(body.variables, { accountId: 'account' });
    assert.equal(new Headers(options.headers).get('authorization'), 'Bearer session');
    return Response.json({ data: { balanceSummary: summary } });
  }, 'session');

  try {
    const { data } = await client.query({ query: balanceSummaryQuery, variables: { accountId: 'account' } });
    assert.deepEqual(data?.balanceSummary, summary);
    assert.equal(formatMoney(data.balanceSummary.totalCredits, data.balanceSummary.currency), 'US$ 100,000,000,000,000,015.00');
  } finally {
    client.stop();
  }
});
