import { randomUUID } from 'node:crypto';
import { describe, expect, it, jest } from '@jest/globals';
import { Test } from '@nestjs/testing';

import { GraphqlAuthGuard } from '../../../auth/presentation/graphql/graphql-auth.guard.js';
import { Currency } from '../../../shared/domain/enums/currency.enum.js';
import { Money } from '../../../shared/domain/value-objects/money.js';
import { BalanceSummaryUseCase } from '../../application/use-cases/balance-summary.use-case.js';
import { ListTransactionsUseCase } from '../../application/use-cases/list-transactions.use-case.js';
import { RegisterTransactionUseCase } from '../../application/use-cases/register-transaction.use-case.js';
import { Transaction } from '../../domain/entities/transaction.entity.js';
import { TransactionType } from '../../domain/enums/transaction-type.enum.js';
import { LedgerResolver } from './ledger.resolver.js';

describe('Resolver del ledger', () => {
  it('usa la identidad verificada y convierte el importe sin pasar por number', async () => {
    const user = { userId: randomUUID() };
    const input = {
      accountId: randomUUID(),
      idempotencyKey: randomUUID(),
      type: TransactionType.CREDIT,
      currency: Currency.DOP,
      amount: '9007199254740993',
      description: 'Movimiento',
    };
    const amount = Money.fromMinorUnits(9007199254740993n, Currency.DOP);
    const transaction = Transaction.create({
      ...input,
      amount,
      balanceBefore: Money.zero(Currency.DOP),
      balanceAfter: amount,
    });
    const register = jest
      .fn<RegisterTransactionUseCase['execute']>()
      .mockResolvedValue(transaction);
    const list = jest
      .fn<ListTransactionsUseCase['execute']>()
      .mockResolvedValue({
        items: [transaction],
        total: 1,
        totalPages: 1,
        page: 1,
        limit: 20,
      });
    const summary = jest
      .fn<BalanceSummaryUseCase['execute']>()
      .mockResolvedValue({
        accountId: input.accountId,
        balance: amount,
        totalCredits: amount,
        totalDebits: Money.zero(Currency.DOP),
      });
    const module = await Test.createTestingModule({
      providers: [
        LedgerResolver,
        {
          provide: RegisterTransactionUseCase,
          useValue: { execute: register },
        },
        { provide: ListTransactionsUseCase, useValue: { execute: list } },
        { provide: BalanceSummaryUseCase, useValue: { execute: summary } },
      ],
    })
      .overrideGuard(GraphqlAuthGuard)
      .useValue({ canActivate: () => true })
      .compile();
    try {
      const resolver = module.get(LedgerResolver);
      await expect(
        resolver.registerTransaction(input, user),
      ).resolves.toMatchObject({ amount: input.amount });
      await expect(
        resolver.transactions({ accountId: input.accountId, from: null }, user),
      ).resolves.toMatchObject({ total: 1 });
      await expect(
        resolver.balanceSummary(input.accountId, user),
      ).resolves.toMatchObject({ totalCredits: input.amount });
      expect(register).toHaveBeenCalledWith(
        expect.objectContaining({ userId: user.userId, amount }),
      );
      expect(list).toHaveBeenCalledWith(
        expect.objectContaining({ userId: user.userId, from: undefined }),
      );
      expect(summary).toHaveBeenCalledWith({
        userId: user.userId,
        accountId: input.accountId,
      });
    } finally {
      await module.close();
    }
  });
});
