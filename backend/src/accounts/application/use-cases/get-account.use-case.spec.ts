import { randomUUID } from 'node:crypto';

import {
  describe,
  it,
  expect,
  beforeEach,
  jest,
} from '@jest/globals';

import { GetAccountUseCase } from './get-account.use-case.js';

import type { AccountRepository } from '../../domain/repositories/account.repository.js';

import { Account } from '../../domain/entities/account.entity.js';

import { AccountType } from '../../domain/enums/account-type.enum.js';

import { AccountNotFoundError } from '../errors/account-not-found.error.js';

import { Currency } from '../../../shared/domain/enums/currency.enum.js';

import { Money } from '../../../shared/domain/value-objects/money.js';

describe('GetAccountUseCase', () => {
  let useCase: GetAccountUseCase;
  let account: Account;

  const repository = {
    findById:
      jest.fn<AccountRepository['findById']>(),

    findByIdForUpdate:
      jest.fn<AccountRepository['findByIdForUpdate']>(),

    findByUserId:
      jest.fn<AccountRepository['findByUserId']>(),

    findByAccountNumber:
      jest.fn<AccountRepository['findByAccountNumber']>(),

    existsByAccountNumber:
      jest.fn<AccountRepository['existsByAccountNumber']>(),

    save:
      jest.fn<AccountRepository['save']>(),
  } satisfies AccountRepository;

  beforeEach(() => {
    jest.resetAllMocks();

    account = Account.create({
      userId: randomUUID(),
      accountNumber: '1000000001',
      type: AccountType.SAVINGS,
      currency: Currency.DOP,
    });

    useCase = new GetAccountUseCase(repository);
  });

  it('debe recuperar una cuenta perteneciente al usuario', async () => {
    repository.findById.mockResolvedValue(account);

    const result = await useCase.execute({
      accountId: account.id,
      userId: account.userId,
    });

    expect(result).toBe(account);

    expect(repository.findById).toHaveBeenCalledWith(
      account.id,
    );
  });

  it('debe retornar el saldo actual de la cuenta', async () => {
    account.credit(
      Money.fromMinorUnits(150000n, Currency.DOP),
    );

    repository.findById.mockResolvedValue(account);

    const result = await useCase.execute({
      accountId: account.id,
      userId: account.userId,
    });

    expect(result.balance.amount).toBe(150000n);
  });

  it('debe rechazar la consulta de una cuenta inexistente', async () => {
    repository.findById.mockResolvedValue(null);

    await expect(
      useCase.execute({
        accountId: randomUUID(),
        userId: account.userId,
      }),
    ).rejects.toThrow(AccountNotFoundError);
  });

  it('debe impedir que un usuario consulte una cuenta ajena', async () => {
    repository.findById.mockResolvedValue(account);

    await expect(
      useCase.execute({
        accountId: account.id,
        userId: randomUUID(),
      }),
    ).rejects.toThrow(AccountNotFoundError);
  });

  it('debe propagar los errores de infraestructura', async () => {
    repository.findById.mockRejectedValue(
      new Error('Error de conexión'),
    );

    await expect(
      useCase.execute({
        accountId: account.id,
        userId: account.userId,
      }),
    ).rejects.toThrow('Error de conexión');
  });
});