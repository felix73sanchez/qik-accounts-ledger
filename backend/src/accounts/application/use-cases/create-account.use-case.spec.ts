import { randomUUID } from 'node:crypto';

import {
  describe,
  it,
  expect,
  beforeEach,
  jest,
} from '@jest/globals';

import { CreateAccountUseCase } from './create-account.use-case.js';

import type { AccountRepository } from '../../domain/repositories/account.repository.js';

import { Account } from '../../domain/entities/account.entity.js';

import { AccountType } from '../../domain/enums/account-type.enum.js';

import { AccountStatus } from '../../domain/enums/account-status.enum.js';

import { Currency } from '../../../shared/domain/enums/currency.enum.js';

import { AccountNumberGenerationError } from '../errors/account-number-generation.error.js';

describe('CreateAccountUseCase', () => {
  let useCase: CreateAccountUseCase;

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

  const input = {
    userId: randomUUID(),
    type: AccountType.SAVINGS,
    currency: Currency.DOP,
  };

  beforeEach(() => {
    jest.resetAllMocks();

    repository.existsByAccountNumber.mockResolvedValue(
      false,
    );

    repository.save.mockResolvedValue(undefined);

    useCase = new CreateAccountUseCase(repository);
  });

  it('debe crear una cuenta bancaria válida', async () => {
    const account = await useCase.execute(input);

    expect(account).toBeInstanceOf(Account);
    expect(account.userId).toBe(input.userId);
    expect(account.type).toBe(input.type);
    expect(account.currency).toBe(input.currency);
    expect(account.status).toBe(AccountStatus.ACTIVE);
    expect(account.balance.amount).toBe(0n);
  });

  it('debe generar un número de cuenta de diez dígitos', async () => {
    const account = await useCase.execute(input);

    expect(account.accountNumber).toMatch(/^\d{10}$/);
  });

  it('debe persistir la cuenta creada', async () => {
    const account = await useCase.execute(input);

    expect(repository.save).toHaveBeenCalledTimes(1);

    expect(repository.save).toHaveBeenCalledWith(
      account,
    );
  });

  it('debe reintentar cuando el número de cuenta ya existe', async () => {
    repository.existsByAccountNumber
      .mockResolvedValueOnce(true)
      .mockResolvedValueOnce(false);

    const account = await useCase.execute(input);

    expect(account).toBeInstanceOf(Account);

    expect(
      repository.existsByAccountNumber,
    ).toHaveBeenCalledTimes(2);

    expect(repository.save).toHaveBeenCalledTimes(1);
  });

  it('debe rechazar la creación al agotar los intentos', async () => {
    repository.existsByAccountNumber.mockResolvedValue(
      true,
    );

    await expect(
      useCase.execute(input),
    ).rejects.toThrow(AccountNumberGenerationError);

    expect(
      repository.existsByAccountNumber,
    ).toHaveBeenCalledTimes(5);

    expect(repository.save).not.toHaveBeenCalled();
  });

  it('debe propagar los errores de persistencia', async () => {
    repository.save.mockRejectedValue(
      new Error('Error de persistencia'),
    );

    await expect(
      useCase.execute(input),
    ).rejects.toThrow('Error de persistencia');
  });
});