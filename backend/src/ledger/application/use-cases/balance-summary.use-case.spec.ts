import { randomUUID } from 'node:crypto';

import {
  describe,
  it,
  expect,
  beforeEach,
  jest,
} from '@jest/globals';

import {
  BalanceSummaryUseCase,
  type BalanceSummaryInput,
} from './balance-summary.use-case.js';

import type { BalanceSummaryReader } from '../ports/balance-summary-reader.port.js';

import type { BalanceSummary } from '../models/balance-summary.model.js';

import { AccountNotFoundError } from '../../../accounts/application/errors/account-not-found.error.js';

import { Money } from '../../../shared/domain/value-objects/money.js';

import { Currency } from '../../../shared/domain/enums/currency.enum.js';

describe('BalanceSummaryUseCase', () => {
  let useCase: BalanceSummaryUseCase;

  let input: BalanceSummaryInput;

  let summary: BalanceSummary;

  const reader = {
    findByAccountId:
      jest.fn<BalanceSummaryReader['findByAccountId']>(),
  } satisfies BalanceSummaryReader;

  function money(amount: bigint): Money {
    return Money.fromMinorUnits(
      amount,
      Currency.DOP,
    );
  }

  beforeEach(() => {
    jest.resetAllMocks();

    input = {
      userId: randomUUID(),
      accountId: randomUUID(),
    };

    summary = {
      accountId: input.accountId,
      balance: money(140000n),
      totalCredits: money(190000n),
      totalDebits: money(50000n),
    };

    reader.findByAccountId.mockResolvedValue(
      summary,
    );

    useCase = new BalanceSummaryUseCase(reader);
  });

  it('debe recuperar el resumen financiero de una cuenta', async () => {
    const result = await useCase.execute(input);

    expect(result).toEqual(summary);

    expect(result.accountId).toBe(
      input.accountId,
    );
  });

  it('debe retornar el saldo actual de la cuenta', async () => {
    const result = await useCase.execute(input);

    expect(result.balance.amount).toBe(
      140000n,
    );

    expect(result.balance.currency).toBe(
      Currency.DOP,
    );
  });

  it('debe retornar el total de créditos y débitos', async () => {
    const result = await useCase.execute(input);

    expect(result.totalCredits.amount).toBe(
      190000n,
    );

    expect(result.totalDebits.amount).toBe(
      50000n,
    );
  });

  it('debe consultar el resumen utilizando la cuenta y el usuario', async () => {
    await useCase.execute(input);

    expect(
      reader.findByAccountId,
    ).toHaveBeenCalledTimes(1);

    expect(
      reader.findByAccountId,
    ).toHaveBeenCalledWith(
      input.accountId,
      input.userId,
    );
  });

  it('debe retornar valores en cero para una cuenta sin movimientos', async () => {
    reader.findByAccountId.mockResolvedValue({
      accountId: input.accountId,
      balance: money(0n),
      totalCredits: money(0n),
      totalDebits: money(0n),
    });

    const result = await useCase.execute(input);

    expect(result.balance.isZero()).toBe(true);

    expect(result.totalCredits.isZero()).toBe(
      true,
    );

    expect(result.totalDebits.isZero()).toBe(
      true,
    );
  });

  it('debe rechazar una cuenta inexistente o ajena', async () => {
    reader.findByAccountId.mockResolvedValue(
      null,
    );

    await expect(
      useCase.execute(input),
    ).rejects.toThrow(AccountNotFoundError);
  });

  it('debe propagar los errores de infraestructura', async () => {
    reader.findByAccountId.mockRejectedValue(
      new Error('Error de conexión'),
    );

    await expect(
      useCase.execute(input),
    ).rejects.toThrow('Error de conexión');
  });
});