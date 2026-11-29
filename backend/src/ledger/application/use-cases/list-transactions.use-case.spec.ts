import { randomUUID } from 'node:crypto';

import {
  describe,
  it,
  expect,
  beforeEach,
  jest,
} from '@jest/globals';

import {
  ListTransactionsUseCase,
  type ListTransactionsInput,
} from './list-transactions.use-case.js';

import type { AccountRepository } from '../../../accounts/domain/repositories/account.repository.js';

import type { TransactionRepository } from '../repositories/transaction.repository.js';

import type { PaginatedResult } from '../../../shared/application/types/paginated-result.type.js';

import { Account } from '../../../accounts/domain/entities/account.entity.js';

import { AccountType } from '../../../accounts/domain/enums/account-type.enum.js';

import { AccountNotFoundError } from '../../../accounts/application/errors/account-not-found.error.js';

import { Transaction } from '../../domain/entities/transaction.entity.js';

import { TransactionType } from '../../domain/enums/transaction-type.enum.js';

import { Money } from '../../../shared/domain/value-objects/money.js';

import { Currency } from '../../../shared/domain/enums/currency.enum.js';

import { InvalidPaginationError } from '../../../shared/application/errors/invalid-pagination.error.js';

import { InvalidTransactionFilterError } from '../errors/invalid-transaction-filter.error.js';

describe('ListTransactionsUseCase', () => {
  let useCase: ListTransactionsUseCase;

  let account: Account;

  let transaction: Transaction;

  let input: ListTransactionsInput;

  let paginatedResult: PaginatedResult<Transaction>;

  const accountRepository = {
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

  const transactionRepository = {
    findById:
      jest.fn<TransactionRepository['findById']>(),

    findByIdempotencyKey:
      jest.fn<TransactionRepository['findByIdempotencyKey']>(),

    findByAccountId:
      jest.fn<TransactionRepository['findByAccountId']>(),

    append:
      jest.fn<TransactionRepository['append']>(),
  } satisfies TransactionRepository;

  function money(amount: bigint): Money {
    return Money.fromMinorUnits(
      amount,
      Currency.DOP,
    );
  }

  beforeEach(() => {
    jest.resetAllMocks();

    account = Account.create({
      userId: randomUUID(),
      accountNumber: '1000000001',
      type: AccountType.SAVINGS,
      currency: Currency.DOP,
    });

    transaction = Transaction.create({
      accountId: account.id,
      type: TransactionType.CREDIT,
      amount: money(50000n),
      balanceBefore: money(0n),
      balanceAfter: money(50000n),
      description: 'Depósito bancario',
      idempotencyKey: randomUUID(),
    });

    input = {
      userId: account.userId,
      accountId: account.id,
    };

    paginatedResult = {
      items: [transaction],
      total: 1,
      page: 1,
      limit: 20,
      totalPages: 1,
    };

    accountRepository.findById.mockResolvedValue(
      account,
    );

    transactionRepository.findByAccountId.mockResolvedValue(
      paginatedResult,
    );

    useCase = new ListTransactionsUseCase(
      accountRepository,
      transactionRepository,
    );
  });

  describe('Consulta de movimientos', () => {
    it('debe recuperar los movimientos de una cuenta', async () => {
      const result = await useCase.execute(input);

      expect(result).toEqual(paginatedResult);

      expect(result.items).toHaveLength(1);

      expect(result.items[0]?.id).toBe(
        transaction.id,
      );
    });

    it('debe utilizar la paginación predeterminada', async () => {
      await useCase.execute(input);

      expect(
        transactionRepository.findByAccountId,
      ).toHaveBeenCalledWith({
        accountId: account.id,
        page: 1,
        limit: 20,
      });
    });

    it('debe aplicar los parámetros de paginación proporcionados', async () => {
      await useCase.execute({
        ...input,
        page: 3,
        limit: 50,
      });

      expect(
        transactionRepository.findByAccountId,
      ).toHaveBeenCalledWith({
        accountId: account.id,
        page: 3,
        limit: 50,
      });
    });

    it('debe retornar una lista vacía cuando no existen movimientos', async () => {
      transactionRepository.findByAccountId.mockResolvedValue({
        items: [],
        total: 0,
        page: 1,
        limit: 20,
        totalPages: 0,
      });

      const result = await useCase.execute(input);

      expect(result).toEqual({
        items: [],
        total: 0,
        page: 1,
        limit: 20,
        totalPages: 0,
      });
    });

    it('debe permitir consultar los movimientos de una cuenta bloqueada', async () => {
      account.block();

      const result = await useCase.execute(input);

      expect(result).toEqual(paginatedResult);
    });

    it('debe permitir consultar los movimientos de una cuenta cerrada', async () => {
      account.close();

      const result = await useCase.execute(input);

      expect(result).toEqual(paginatedResult);
    });
  });

  describe('Autorización', () => {
    it('debe comprobar la existencia de la cuenta', async () => {
      await useCase.execute(input);

      expect(
        accountRepository.findById,
      ).toHaveBeenCalledWith(account.id);
    });

    it('debe rechazar una cuenta inexistente', async () => {
      accountRepository.findById.mockResolvedValue(
        null,
      );

      await expect(
        useCase.execute(input),
      ).rejects.toThrow(AccountNotFoundError);

      expect(
        transactionRepository.findByAccountId,
      ).not.toHaveBeenCalled();
    });

    it('debe impedir consultar movimientos de una cuenta ajena', async () => {
      await expect(
        useCase.execute({
          ...input,
          userId: randomUUID(),
        }),
      ).rejects.toThrow(AccountNotFoundError);

      expect(
        transactionRepository.findByAccountId,
      ).not.toHaveBeenCalled();
    });
  });

  describe('Filtros de movimientos', () => {
    it.each([
      TransactionType.CREDIT,
      TransactionType.DEBIT,
    ])('debe filtrar movimientos de tipo %s', async (type) => {
      await useCase.execute({
        ...input,
        type,
      });

      expect(
        transactionRepository.findByAccountId,
      ).toHaveBeenCalledWith({
        accountId: account.id,
        type,
        page: 1,
        limit: 20,
      });
    });

    it('debe filtrar movimientos desde una fecha', async () => {
      const from = new Date(
        '2026-01-01T00:00:00Z',
      );

      await useCase.execute({
        ...input,
        from,
      });

      expect(
        transactionRepository.findByAccountId,
      ).toHaveBeenCalledWith({
        accountId: account.id,
        from,
        page: 1,
        limit: 20,
      });
    });

    it('debe filtrar movimientos hasta una fecha', async () => {
      const to = new Date(
        '2026-01-31T23:59:59Z',
      );

      await useCase.execute({
        ...input,
        to,
      });

      expect(
        transactionRepository.findByAccountId,
      ).toHaveBeenCalledWith({
        accountId: account.id,
        to,
        page: 1,
        limit: 20,
      });
    });

    it('debe combinar los filtros de tipo, fechas y paginación', async () => {
      const from = new Date(
        '2026-01-01T00:00:00Z',
      );

      const to = new Date(
        '2026-01-31T23:59:59Z',
      );

      await useCase.execute({
        ...input,
        type: TransactionType.DEBIT,
        from,
        to,
        page: 2,
        limit: 10,
      });

      expect(
        transactionRepository.findByAccountId,
      ).toHaveBeenCalledWith({
        accountId: account.id,
        type: TransactionType.DEBIT,
        from,
        to,
        page: 2,
        limit: 10,
      });
    });

    it('debe permitir fechas inicial y final iguales', async () => {
      const date = new Date(
        '2026-01-15T12:00:00Z',
      );

      await useCase.execute({
        ...input,
        from: date,
        to: date,
      });

      expect(
        transactionRepository.findByAccountId,
      ).toHaveBeenCalledWith({
        accountId: account.id,
        from: date,
        to: date,
        page: 1,
        limit: 20,
      });
    });
  });

  describe('Validación de parámetros', () => {
    it('debe rechazar un tipo de movimiento inválido', async () => {
      await expect(
        useCase.execute({
          ...input,
          type: 'INVALID' as TransactionType,
        }),
      ).rejects.toThrow(
        InvalidTransactionFilterError,
      );

      expect(
        accountRepository.findById,
      ).not.toHaveBeenCalled();

      expect(
        transactionRepository.findByAccountId,
      ).not.toHaveBeenCalled();
    });

    it('debe rechazar una fecha inicial inválida', async () => {
      await expect(
        useCase.execute({
          ...input,
          from: new Date(NaN),
        }),
      ).rejects.toThrow(
        InvalidTransactionFilterError,
      );

      expect(
        transactionRepository.findByAccountId,
      ).not.toHaveBeenCalled();
    });

    it('debe rechazar una fecha final inválida', async () => {
      await expect(
        useCase.execute({
          ...input,
          to: new Date(NaN),
        }),
      ).rejects.toThrow(
        InvalidTransactionFilterError,
      );

      expect(
        transactionRepository.findByAccountId,
      ).not.toHaveBeenCalled();
    });

    it('debe rechazar un rango de fechas invertido', async () => {
      await expect(
        useCase.execute({
          ...input,
          from: new Date('2026-02-01T00:00:00Z'),
          to: new Date('2026-01-01T00:00:00Z'),
        }),
      ).rejects.toThrow(
        InvalidTransactionFilterError,
      );

      expect(
        transactionRepository.findByAccountId,
      ).not.toHaveBeenCalled();
    });

    it.each([0, -1, 1.5])(
      'debe rechazar una página inválida de %s',
      async (page) => {
        await expect(
          useCase.execute({
            ...input,
            page,
          }),
        ).rejects.toThrow(
          InvalidPaginationError,
        );

        expect(
          accountRepository.findById,
        ).not.toHaveBeenCalled();
      },
    );

    it.each([0, -1, 101, 1.5])(
      'debe rechazar un límite inválido de %s',
      async (limit) => {
        await expect(
          useCase.execute({
            ...input,
            limit,
          }),
        ).rejects.toThrow(
          InvalidPaginationError,
        );

        expect(
          transactionRepository.findByAccountId,
        ).not.toHaveBeenCalled();
      },
    );
  });

  describe('Errores de infraestructura', () => {
    it('debe propagar los errores del repositorio de cuentas', async () => {
      accountRepository.findById.mockRejectedValue(
        new Error('Error de conexión'),
      );

      await expect(
        useCase.execute(input),
      ).rejects.toThrow('Error de conexión');

      expect(
        transactionRepository.findByAccountId,
      ).not.toHaveBeenCalled();
    });

    it('debe propagar los errores del repositorio de movimientos', async () => {
      transactionRepository.findByAccountId.mockRejectedValue(
        new Error('Error de persistencia'),
      );

      await expect(
        useCase.execute(input),
      ).rejects.toThrow('Error de persistencia');
    });
  });
});