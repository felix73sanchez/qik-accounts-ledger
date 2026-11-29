import { randomUUID } from 'node:crypto';

import {
  describe,
  it,
  expect,
  beforeEach,
  jest,
} from '@jest/globals';

import { ListAccountsUseCase } from './list-accounts.use-case.js';
import type { AccountRepository } from '../../domain/repositories/account.repository.js';
import { Account } from '../../domain/entities/account.entity.js';
import { AccountType } from '../../domain/enums/account-type.enum.js';
import { Currency } from '../../../shared/domain/enums/currency.enum.js';

describe('ListAccountsUseCase', () => {
  let useCase: ListAccountsUseCase;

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

  const userId = randomUUID();

  beforeEach(() => {
    jest.resetAllMocks();

    useCase = new ListAccountsUseCase(repository);
  });

  it('debe recuperar las cuentas del usuario', async () => {
    const accounts = [
      Account.create({
        userId,
        accountNumber: '1000000001',
        type: AccountType.SAVINGS,
        currency: Currency.DOP,
      }),

      Account.create({
        userId,
        accountNumber: '1000000002',
        type: AccountType.CHECKING,
        currency: Currency.USD,
      }),
    ];

    repository.findByUserId.mockResolvedValue(accounts);

    const result = await useCase.execute(userId);

    expect(result).toEqual(accounts);

    expect(
      repository.findByUserId,
    ).toHaveBeenCalledWith(userId);
  });

  it('debe retornar una lista vacía cuando el usuario no tiene cuentas', async () => {
    repository.findByUserId.mockResolvedValue([]);

    const result = await useCase.execute(userId);

    expect(result).toEqual([]);
  });

  it('debe propagar los errores del repositorio', async () => {
    repository.findByUserId.mockRejectedValue(
      new Error('Error de conexión'),
    );

    await expect(
      useCase.execute(userId),
    ).rejects.toThrow('Error de conexión');
  });
});