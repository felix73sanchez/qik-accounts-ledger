import { randomUUID } from 'node:crypto';

import {
  describe,
  it,
  expect,
  beforeEach,
  jest,
} from '@jest/globals';

import {
  RegisterTransactionUseCase,
  type RegisterTransactionInput,
} from './register-transaction.use-case.js';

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

import { InvalidIdempotencyKeyError } from '../../domain/errors/invalid-idempotency-key.error.js';

import { IdempotencyConflictError } from '../errors/idempotency-conflict.error.js';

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

    findByIdempotencyKey:
      jest.fn<TransactionRepository['findByIdempotencyKey']>(),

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

    transactions.findByIdempotencyKey.mockResolvedValue(null);

    transactions.append.mockResolvedValue(undefined);

    useCase = new RegisterTransactionUseCase(unitOfWork);
  });

  // Construye un importe en unidades monetarias menores.
  function money(amount: bigint): Money {
    return Money.fromMinorUnits(amount, Currency.DOP);
  }

  // Construye una solicitud independiente para cada operación.
  function createInput(
    type: TransactionType = TransactionType.CREDIT,
    amount: bigint = 50000n,
  ): RegisterTransactionInput {
    return {
      userId,
      accountId: account.id,
      type,
      amount: money(amount),
      description: 'Movimiento bancario de prueba',
      reference: 'REF-001',
      idempotencyKey: randomUUID(),
    };
  }

  describe('Registro de créditos y débitos', () => {
    it('debe registrar correctamente un crédito', async () => {
      const input = createInput(
        TransactionType.CREDIT,
        50000n,
      );

      const result = await useCase.execute(input);

      expect(result).toBeInstanceOf(Transaction);

      expect(result.type).toBe(TransactionType.CREDIT);

      expect(result.amount.amount).toBe(50000n);

      expect(result.balanceBefore.amount).toBe(0n);

      expect(result.balanceAfter.amount).toBe(50000n);

      expect(result.idempotencyKey).toBe(
        input.idempotencyKey,
      );

      expect(account.balance.amount).toBe(50000n);
    });

    it('debe registrar correctamente un débito', async () => {
      account.credit(money(100000n));

      const result = await useCase.execute(
        createInput(TransactionType.DEBIT, 30000n),
      );

      expect(result.type).toBe(TransactionType.DEBIT);

      expect(result.balanceBefore.amount).toBe(100000n);

      expect(result.balanceAfter.amount).toBe(70000n);

      expect(account.balance.amount).toBe(70000n);
    });

    it('debe permitir un débito igual al saldo disponible', async () => {
      account.credit(money(50000n));

      const result = await useCase.execute(
        createInput(TransactionType.DEBIT, 50000n),
      );

      expect(result.balanceAfter.amount).toBe(0n);

      expect(account.balance.isZero()).toBe(true);
    });

    it('debe recuperar la cuenta utilizando bloqueo pesimista', async () => {
      const input = createInput();

      await useCase.execute(input);

      expect(accounts.findByIdForUpdate).toHaveBeenCalledWith(
        input.accountId,
      );

      expect(accounts.findById).not.toHaveBeenCalled();
    });

    it('debe persistir la cuenta y registrar el movimiento', async () => {
      const result = await useCase.execute(createInput());

      expect(accounts.save).toHaveBeenCalledTimes(1);

      expect(accounts.save).toHaveBeenCalledWith(account);

      expect(transactions.append).toHaveBeenCalledTimes(1);

      expect(transactions.append).toHaveBeenCalledWith(result);
    });
  });

  describe('Autorización de movimientos', () => {
    it('debe rechazar una cuenta inexistente', async () => {
      accounts.findByIdForUpdate.mockResolvedValue(null);

      await expect(
        useCase.execute(createInput()),
      ).rejects.toThrow(AccountNotFoundError);

      expect(
        transactions.findByIdempotencyKey,
      ).not.toHaveBeenCalled();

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

      expect(
        transactions.findByIdempotencyKey,
      ).not.toHaveBeenCalled();

      expect(accounts.save).not.toHaveBeenCalled();

      expect(transactions.append).not.toHaveBeenCalled();
    });
  });

  describe('Validaciones financieras', () => {
    it('debe rechazar un débito con fondos insuficientes', async () => {
      account.credit(money(20000n));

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

  describe('Idempotencia de movimientos', () => {
    it('debe retornar el movimiento existente cuando se repite una solicitud', async () => {
      const input = createInput();

      const original = await useCase.execute(input);

      transactions.findByIdempotencyKey.mockResolvedValue(
        original,
      );

      const result = await useCase.execute(input);

      expect(result).toBe(original);

      expect(result.id).toBe(original.id);

      expect(account.balance.amount).toBe(50000n);

      expect(accounts.save).toHaveBeenCalledTimes(1);

      expect(transactions.append).toHaveBeenCalledTimes(1);
    });

    it('debe buscar la clave de idempotencia dentro de la cuenta', async () => {
      const input = createInput();

      await useCase.execute(input);

      expect(
        transactions.findByIdempotencyKey,
      ).toHaveBeenCalledWith(
        account.id,
        input.idempotencyKey,
      );

      // Comprueba que el bloqueo se solicitó antes de buscar la clave.
      const lockOrder =
        accounts.findByIdForUpdate.mock.invocationCallOrder[0];

      const lookupOrder =
        transactions.findByIdempotencyKey.mock.invocationCallOrder[0];

      expect(lockOrder).toBeDefined();
      expect(lookupOrder).toBeDefined();

      expect(lockOrder!).toBeLessThan(lookupOrder!);
    });

    it('debe rechazar una clave reutilizada con un importe diferente', async () => {
      const input = createInput();

      const original = await useCase.execute(input);

      transactions.findByIdempotencyKey.mockResolvedValue(
        original,
      );

      await expect(
        useCase.execute({
          ...input,
          amount: money(70000n),
        }),
      ).rejects.toThrow(IdempotencyConflictError);

      expect(account.balance.amount).toBe(50000n);

      expect(accounts.save).toHaveBeenCalledTimes(1);

      expect(transactions.append).toHaveBeenCalledTimes(1);
    });

    it('debe rechazar una clave reutilizada con un tipo diferente', async () => {
      const input = createInput();

      const original = await useCase.execute(input);

      transactions.findByIdempotencyKey.mockResolvedValue(
        original,
      );

      await expect(
        useCase.execute({
          ...input,
          type: TransactionType.DEBIT,
        }),
      ).rejects.toThrow(IdempotencyConflictError);

      expect(transactions.append).toHaveBeenCalledTimes(1);
    });

    it('debe rechazar una clave reutilizada con una descripción diferente', async () => {
      const input = createInput();

      const original = await useCase.execute(input);

      transactions.findByIdempotencyKey.mockResolvedValue(
        original,
      );

      await expect(
        useCase.execute({
          ...input,
          description: 'Otro movimiento',
        }),
      ).rejects.toThrow(IdempotencyConflictError);

      expect(transactions.append).toHaveBeenCalledTimes(1);
    });

    it('debe rechazar una clave reutilizada con una referencia diferente', async () => {
      const input = createInput();

      const original = await useCase.execute(input);

      transactions.findByIdempotencyKey.mockResolvedValue(
        original,
      );

      await expect(
        useCase.execute({
          ...input,
          reference: 'REF-002',
        }),
      ).rejects.toThrow(IdempotencyConflictError);

      expect(transactions.append).toHaveBeenCalledTimes(1);
    });

    it('debe rechazar una clave reutilizada con una moneda diferente', async () => {
      const input = createInput();

      const original = await useCase.execute(input);

      transactions.findByIdempotencyKey.mockResolvedValue(
        original,
      );

      await expect(
        useCase.execute({
          ...input,
          amount: Money.fromMinorUnits(
            50000n,
            Currency.USD,
          ),
        }),
      ).rejects.toThrow(IdempotencyConflictError);

      expect(transactions.append).toHaveBeenCalledTimes(1);
    });

    it('debe permitir movimientos iguales con claves diferentes', async () => {
      const input = createInput();

      const first = await useCase.execute(input);

      const second = await useCase.execute({
        ...input,
        idempotencyKey: randomUUID(),
      });

      expect(first.id).not.toBe(second.id);

      expect(first.idempotencyKey).not.toBe(
        second.idempotencyKey,
      );

      expect(account.balance.amount).toBe(100000n);

      expect(accounts.save).toHaveBeenCalledTimes(2);

      expect(transactions.append).toHaveBeenCalledTimes(2);
    });

    it('debe rechazar una clave de idempotencia inválida', async () => {
      await expect(
        useCase.execute({
          ...createInput(),
          idempotencyKey: 'invalid-key',
        }),
      ).rejects.toThrow(InvalidIdempotencyKeyError);

      expect(accounts.findByIdForUpdate).not.toHaveBeenCalled();

      expect(
        transactions.findByIdempotencyKey,
      ).not.toHaveBeenCalled();

      expect(accounts.save).not.toHaveBeenCalled();

      expect(transactions.append).not.toHaveBeenCalled();
    });

    it('debe retornar un débito existente aunque ya no haya fondos disponibles', async () => {
      account.credit(money(50000n));

      const input = createInput(
        TransactionType.DEBIT,
        50000n,
      );

      const original = await useCase.execute(input);

      expect(account.balance.isZero()).toBe(true);

      transactions.findByIdempotencyKey.mockResolvedValue(
        original,
      );

      const result = await useCase.execute(input);

      expect(result.id).toBe(original.id);

      expect(account.balance.isZero()).toBe(true);

      expect(accounts.save).toHaveBeenCalledTimes(1);

      expect(transactions.append).toHaveBeenCalledTimes(1);
    });
  });
});