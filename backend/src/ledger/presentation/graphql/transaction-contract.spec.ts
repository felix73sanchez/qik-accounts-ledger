import { describe, expect, it } from '@jest/globals';
import { randomUUID } from 'node:crypto';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';

import { Account } from '../../../accounts/domain/entities/account.entity.js';
import { AccountType } from '../../../accounts/domain/enums/account-type.enum.js';
import { InvalidTransactionAmountError } from '../../../accounts/domain/errors/invalid-transaction-amount.error.js';
import { Currency } from '../../../shared/domain/enums/currency.enum.js';
import { Money } from '../../../shared/domain/value-objects/money.js';
import { Transaction } from '../../domain/entities/transaction.entity.js';
import { TransactionType } from '../../domain/enums/transaction-type.enum.js';
import { ListTransactionsInput } from './list-transactions.input.js';
import {
  RegisterTransactionInput,
  toTransactionAmount,
} from './register-transaction.input.js';
import {
  toBalanceSummaryModel,
  toTransactionModel,
} from './transaction.model.js';

const max = 9_223_372_036_854_775_807n;
const money = (amount: bigint) => Money.fromMinorUnits(amount, Currency.DOP);
const fixture = {
  accountId: randomUUID(),
  idempotencyKey: randomUUID(),
  type: TransactionType.CREDIT,
  currency: Currency.DOP,
  amount: max.toString(),
  description: 'Movimiento de prueba',
};

describe('Contratos GraphQL del ledger', () => {
  it.each(['', '0', '-1', '1.5', '1e3', ' 1', '9223372036854775808'])(
    'rechaza un importe no persistible: %s',
    (amount) =>
      expect(() => toTransactionAmount(amount, Currency.DOP)).toThrow(
        InvalidTransactionAmountError,
      ),
  );

  it('preserva importes exactos y no limita totales agregados al rango persistible', async () => {
    const input = plainToInstance(RegisterTransactionInput, fixture);
    await expect(validate(input)).resolves.toEqual([]);
    const amount = toTransactionAmount(input.amount, input.currency);
    expect(amount.amount).toBe(max);
    const transaction = Transaction.create({
      ...fixture,
      amount,
      balanceBefore: money(0n),
      balanceAfter: amount,
    });
    expect(toTransactionModel(transaction)).toMatchObject({
      amount: max.toString(),
      balanceBefore: '0',
      balanceAfter: max.toString(),
    });
    expect(
      toBalanceSummaryModel({
        accountId: fixture.accountId,
        balance: amount,
        totalCredits: money(max * 2n),
        totalDebits: amount,
      }),
    ).toMatchObject({
      balance: max.toString(),
      totalCredits: (max * 2n).toString(),
    });
  });

  it('rechaza un saldo que desbordaría BIGINT y deja el saldo original intacto', () => {
    const account = Account.create({
      userId: randomUUID(),
      accountNumber: '1234567890',
      type: AccountType.SAVINGS,
      currency: Currency.DOP,
    });
    account.credit(money(max));
    expect(() => account.credit(money(1n))).toThrow(
      InvalidTransactionAmountError,
    );
    expect(account.balance.amount).toBe(max);
  });

  it.each([{ description: 'x'.repeat(256) }, { reference: 'x'.repeat(101) }])(
    'rechaza textos que exceden la columna antes de persistirlos',
    (text) =>
      expect(() =>
        Transaction.create({
          ...fixture,
          ...text,
          amount: money(1n),
          balanceBefore: money(0n),
          balanceAfter: money(1n),
        }),
      ).toThrow(),
  );
  it('valida filtros, fecha y paginación antes de consultar el ledger', async () => {
    const invalid = plainToInstance(ListTransactionsInput, {
      accountId: 'invalid',
      type: 'OTHER',
      from: new Date(NaN),
      to: '2024-01-01',
      page: 0,
      limit: 101,
    });
    const errors = await validate(invalid);
    expect(errors.map(({ property }) => property).sort()).toEqual([
      'accountId',
      'from',
      'limit',
      'page',
      'to',
      'type',
    ]);
    const valid = plainToInstance(ListTransactionsInput, {
      accountId: fixture.accountId,
      type: TransactionType.DEBIT,
      from: new Date('2024-01-01'),
      to: null,
      page: 2,
      limit: 100,
    });
    await expect(validate(valid)).resolves.toEqual([]);
  });
});
