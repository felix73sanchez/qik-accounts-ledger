import { randomUUID } from 'node:crypto';

import {
  describe,
  it,
  expect,
  beforeEach,
  jest,
} from '@jest/globals';

import { RegisterTransactionUseCase } from './register-transaction.use-case.js';

import type {
  UnitOfWork,
  TransactionContext,
} from '../ports/unit-of-work.port.js';

import type { TransactionRepository } from '../repositories/transaction.repository.js';
import type { AccountRepository } from '../../../accounts/domain/repositories/account.repository.js';
import { Account } from '../../../accounts/domain/entities/account.entity.js';
import { AccountType } from '../../../accounts/domain/enums/account-type.enum.js';
import { AccountNotFoundError } from '../../../accounts/application/errors/account-not-found.error.js';
import { InsufficientFundsError } from '../../../accounts/domain/errors/insufficient-funds.error.js';
import { InvalidAccountStatusError } from '../../../accounts/domain/errors/invalid-account-status.error.js';
import { InvalidTransactionAmountError } from '../../../accounts/domain/errors/invalid-transaction-amount.error.js';
import { Transaction } from '../../domain/entities/transaction.entity.js';
import { TransactionType } from '../../domain/enums/transaction-type.enum.js';
import { InvalidTransactionError } from '../../domain/errors/invalid-transaction.error.js';
import { Money } from '../../../shared/domain/value-objects/money.js';
import { Currency } from '../../../shared/domain/enums/currency.enum.js';
import { CurrencyMismatchError } from '../../../shared/domain/errors/currency-mismatch.error.js';

describe('RegisterTransactionUseCase', () => {
  let useCase: RegisterTransactionUseCase;
  let account: Account;

  const userId = randomUUID();

  const accounts = {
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

  const transactions = {
    findById:
      jest.fn<TransactionRepository['findById']>(),

    findByAccountId:
      jest.fn<TransactionRepository['findByAccountId']>(),

    append:
      jest.fn<TransactionRepository['append']>(),
  } satisfies TransactionRepository;

  const unitOfWork: UnitOfWork = {
    execute<T>(
      operation: (context: TransactionContext) => Promise<T>,
    ): Promise<T> {
      return operation({
        accounts,
        transactions,
      });
    },
  };

  beforeEach(() => {
    jest.resetAllMocks();

    account = Account.create({
      userId,
      accountNumber: '1000000001',
      type: AccountType.SAVINGS,
      currency: Currency.DOP,
    });

    accounts.findByIdForUpdate.mockResolvedValue(account);

    accounts.save.mockResolvedValue(undefined);

    transactions.append.mockResolvedValue(undefined);

    useCase = new RegisterTransactionUseCase(unitOfWork);
  });

  function createInput(
    type: TransactionType = TransactionType.CREDIT,
    amount: bigint = 50000n,
  ) {
    return {
      userId,
      accountId: account.id,
      type,
      amount: Money.fromMinorUnits(amount, Currency.DOP),
      description: 'Movimiento bancario de prueba',
    };
  }

 describe('Registro de créditos y débitos', () => {
  it('debe registrar correctamente un crédito', async () => {
    const result = await useCase.execute(
      createInput(TransactionType.CREDIT, 50000n),
    );

    expect(result).toBeInstanceOf(Transaction);

    expect(result.type).toBe(TransactionType.CREDIT);

    expect(result.amount.amount).toBe(50000n);

    expect(result.balanceBefore.amount).toBe(0n);

    expect(result.balanceAfter.amount).toBe(50000n);

    expect(account.balance.amount).toBe(50000n);
  });

  it('debe registrar correctamente un débito', async () => {
    account.credit(
      Money.fromMinorUnits(100000n, Currency.DOP),
    );

    const result = await useCase.execute(
      createInput(TransactionType.DEBIT, 30000n),
    );

    expect(result.type).toBe(TransactionType.DEBIT);

    expect(result.balanceBefore.amount).toBe(100000n);

    expect(result.balanceAfter.amount).toBe(70000n);

    expect(account.balance.amount).toBe(70000n);
  });

  it('debe permitir un débito igual al saldo disponible', async () => {
    account.credit(
      Money.fromMinorUnits(50000n, Currency.DOP),
    );

    const result = await useCase.execute(
      createInput(TransactionType.DEBIT, 50000n),
    );

    expect(result.balanceAfter.amount).toBe(0n);

    expect(account.balance.isZero()).toBe(true);
  });

  it('debe recuperar la cuenta utilizando bloqueo pesimista', async () => {
    await useCase.execute(createInput());

    expect(
      accounts.findByIdForUpdate,
    ).toHaveBeenCalledWith(account.id);

    expect(accounts.findById).not.toHaveBeenCalled();
  });

  it('debe persistir la cuenta y registrar el movimiento', async () => {
    const transaction = await useCase.execute(
      createInput(),
    );

    expect(accounts.save).toHaveBeenCalledTimes(1);

    expect(accounts.save).toHaveBeenCalledWith(account);

    expect(transactions.append).toHaveBeenCalledTimes(1);

    expect(transactions.append).toHaveBeenCalledWith(
      transaction,
    );
  });
});

describe('Autorización de movimientos', () => {
  it('debe rechazar una cuenta inexistente', async () => {
    accounts.findByIdForUpdate.mockResolvedValue(null);

    await expect(
      useCase.execute(createInput()),
    ).rejects.toThrow(AccountNotFoundError);

    expect(accounts.save).not.toHaveBeenCalled();

    expect(transactions.append).not.toHaveBeenCalled();
  });

  it('debe impedir movimientos sobre cuentas de otros usuarios', async () => {
    await expect(
      useCase.execute({
        ...createInput(),
        userId: randomUUID(),
      }),
    ).rejects.toThrow(AccountNotFoundError);

    expect(account.balance.amount).toBe(0n);

    expect(accounts.save).not.toHaveBeenCalled();

    expect(transactions.append).not.toHaveBeenCalled();
  });
});

describe('Validaciones financieras', () => {
  it('debe rechazar un débito con fondos insuficientes', async () => {
    account.credit(
      Money.fromMinorUnits(20000n, Currency.DOP),
    );

    await expect(
      useCase.execute(
        createInput(TransactionType.DEBIT, 50000n),
      ),
    ).rejects.toThrow(InsufficientFundsError);

    expect(account.balance.amount).toBe(20000n);

    expect(accounts.save).not.toHaveBeenCalled();

    expect(transactions.append).not.toHaveBeenCalled();
  });

  it.each([0n, -100n])(
    'debe rechazar un importe inválido de %s',
    async (amount) => {
      await expect(
        useCase.execute(
          createInput(TransactionType.CREDIT, amount),
        ),
      ).rejects.toThrow(InvalidTransactionAmountError);

      expect(accounts.save).not.toHaveBeenCalled();

      expect(transactions.append).not.toHaveBeenCalled();
    },
  );

  it('debe rechazar movimientos sobre cuentas bloqueadas', async () => {
    account.block();

    await expect(
      useCase.execute(createInput()),
    ).rejects.toThrow(InvalidAccountStatusError);

    expect(accounts.save).not.toHaveBeenCalled();

    expect(transactions.append).not.toHaveBeenCalled();
  });

  it('debe rechazar movimientos con monedas diferentes', async () => {
    await expect(
      useCase.execute({
        ...createInput(),
        amount: Money.fromMinorUnits(
          50000n,
          Currency.USD,
        ),
      }),
    ).rejects.toThrow(CurrencyMismatchError);

    expect(accounts.save).not.toHaveBeenCalled();

    expect(transactions.append).not.toHaveBeenCalled();
  });

  it('debe rechazar un tipo de transacción inválido', async () => {
    await expect(
      useCase.execute({
        ...createInput(),
        type: 'INVALID' as TransactionType,
      }),
    ).rejects.toThrow(InvalidTransactionError);

    expect(accounts.save).not.toHaveBeenCalled();

    expect(transactions.append).not.toHaveBeenCalled();
  });

  it('debe rechazar un movimiento sin descripción', async () => {
    await expect(
      useCase.execute({
        ...createInput(),
        description: '',
      }),
    ).rejects.toThrow(InvalidTransactionError);

    expect(accounts.save).not.toHaveBeenCalled();

    expect(transactions.append).not.toHaveBeenCalled();
  });
});

describe('Manejo de errores de persistencia', () => {
  it('debe propagar un error al persistir la cuenta', async () => {
    accounts.save.mockRejectedValue(
      new Error('Error al actualizar la cuenta'),
    );

    await expect(
      useCase.execute(createInput()),
    ).rejects.toThrow('Error al actualizar la cuenta');

    expect(transactions.append).not.toHaveBeenCalled();
  });

  it('debe propagar un error al registrar el movimiento', async () => {
    transactions.append.mockRejectedValue(
      new Error('Error al registrar el movimiento'),
    );

    await expect(
      useCase.execute(createInput()),
    ).rejects.toThrow('Error al registrar el movimiento');

    expect(accounts.save).toHaveBeenCalledTimes(1);
  });
});

});