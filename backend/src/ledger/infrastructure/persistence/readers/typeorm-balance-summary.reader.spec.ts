import { randomUUID } from 'node:crypto';

import {
  describe,
  it,
  expect,
  beforeEach,
  jest,
} from '@jest/globals';

import type { DataSource } from 'typeorm';

import { TypeOrmBalanceSummaryReader } from './typeorm-balance-summary.reader.js';

import { Money } from '../../../../shared/domain/value-objects/money.js';

import { Currency } from '../../../../shared/domain/enums/currency.enum.js';

describe('TypeOrmBalanceSummaryReader', () => {
  interface SummaryRow {
    account_id: string;
    currency: Currency;
    balance: string;
    total_credits: string;
    total_debits: string;
  }

  let reader: TypeOrmBalanceSummaryReader;

  let accountId: string;

  let userId: string;

  let row: SummaryRow;

  const dataSource = {
    query: jest.fn<
      (
        sql: string,
        parameters: string[],
      ) => Promise<SummaryRow[]>
    >(),
  };

  beforeEach(() => {
    jest.resetAllMocks();

    accountId = randomUUID();

    userId = randomUUID();

    row = {
      account_id: accountId,
      currency: Currency.DOP,
      balance: '140000',
      total_credits: '190000',
      total_debits: '50000',
    };

    dataSource.query.mockResolvedValue([row]);

    reader = new TypeOrmBalanceSummaryReader(
      dataSource as unknown as DataSource,
    );
  });

  it('debe convertir el resultado SQL en un resumen financiero', async () => {
    const result = await reader.findByAccountId(
      accountId,
      userId,
    );

    expect(result).not.toBeNull();

    expect(result?.accountId).toBe(accountId);

    expect(result?.balance).toBeInstanceOf(Money);

    expect(result?.totalCredits).toBeInstanceOf(
      Money,
    );

    expect(result?.totalDebits).toBeInstanceOf(
      Money,
    );

    expect(result?.balance.amount).toBe(140000n);

    expect(result?.totalCredits.amount).toBe(
      190000n,
    );

    expect(result?.totalDebits.amount).toBe(
      50000n,
    );
  });

  it('debe ejecutar una única consulta parametrizada', async () => {
    await reader.findByAccountId(
      accountId,
      userId,
    );

    expect(
      dataSource.query,
    ).toHaveBeenCalledTimes(1);

    expect(
      dataSource.query,
    ).toHaveBeenCalledWith(
      expect.stringContaining(
        'WHERE a.id = $1',
      ),
      [accountId, userId],
    );
  });

  it('debe incluir la propiedad de la cuenta en la consulta', async () => {
    await reader.findByAccountId(
      accountId,
      userId,
    );

    expect(
      dataSource.query,
    ).toHaveBeenCalledWith(
      expect.stringContaining(
        'AND a.user_id = $2',
      ),
      [accountId, userId],
    );
  });

  it('debe conservar la moneda de la cuenta', async () => {
    row.currency = Currency.USD;

    const result = await reader.findByAccountId(
      accountId,
      userId,
    );

    expect(result?.balance.currency).toBe(
      Currency.USD,
    );

    expect(result?.totalCredits.currency).toBe(
      Currency.USD,
    );

    expect(result?.totalDebits.currency).toBe(
      Currency.USD,
    );
  });

  it('debe conservar la precisión de importes superiores al rango seguro de number', async () => {
    row.balance = '9007199254740993';

    row.total_credits = '9007199254740995';

    row.total_debits = '2';

    const result = await reader.findByAccountId(
      accountId,
      userId,
    );

    expect(result?.balance.amount).toBe(
      9007199254740993n,
    );

    expect(result?.totalCredits.amount).toBe(
      9007199254740995n,
    );

    expect(result?.totalDebits.amount).toBe(2n);
  });

  it('debe retornar valores en cero cuando no existen movimientos', async () => {
    dataSource.query.mockResolvedValue([
      {
        account_id: accountId,
        currency: Currency.DOP,
        balance: '0',
        total_credits: '0',
        total_debits: '0',
      },
    ]);

    const result = await reader.findByAccountId(
      accountId,
      userId,
    );

    expect(result?.balance.isZero()).toBe(true);

    expect(result?.totalCredits.isZero()).toBe(
      true,
    );

    expect(result?.totalDebits.isZero()).toBe(
      true,
    );
  });

  it('debe retornar null cuando la consulta no devuelve registros', async () => {
    dataSource.query.mockResolvedValue([]);

    const result = await reader.findByAccountId(
      accountId,
      userId,
    );

    expect(result).toBeNull();
  });

  it('debe propagar los errores de PostgreSQL', async () => {
    dataSource.query.mockRejectedValue(
      new Error('Error de persistencia'),
    );

    await expect(
      reader.findByAccountId(
        accountId,
        userId,
      ),
    ).rejects.toThrow('Error de persistencia');
  });
});