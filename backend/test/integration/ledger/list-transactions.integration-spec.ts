import {
  describe,
  it,
  expect,
  beforeAll,
  beforeEach,
  afterEach,
  afterAll,
} from '@jest/globals';

import { randomUUID } from 'node:crypto';

import type { DataSource } from 'typeorm';

import { createTestDataSource } from '../setup/test-data-source.js';

import { User } from '../../../src/users/domain/entities/user.entity.js';

import { UserOrmEntity } from '../../../src/users/infrastructure/persistence/entities/user.orm-entity.js';

import { TypeOrmUserRepository } from '../../../src/users/infrastructure/persistence/repositories/typeorm-user.repository.js';

import { Account } from '../../../src/accounts/domain/entities/account.entity.js';

import { AccountType } from '../../../src/accounts/domain/enums/account-type.enum.js';

import { AccountNotFoundError } from '../../../src/accounts/application/errors/account-not-found.error.js';

import { AccountOrmEntity } from '../../../src/accounts/infrastructure/persistence/entities/account.orm-entity.js';

import { TypeOrmAccountRepository } from '../../../src/accounts/infrastructure/persistence/repositories/typeorm-account.repository.js';

import { Transaction } from '../../../src/ledger/domain/entities/transaction.entity.js';

import { TransactionType } from '../../../src/ledger/domain/enums/transaction-type.enum.js';

import { TransactionOrmEntity } from '../../../src/ledger/infrastructure/persistence/entities/transaction.orm-entity.js';

import { TypeOrmTransactionRepository } from '../../../src/ledger/infrastructure/persistence/repositories/typeorm-transaction.repository.js';

import { TypeOrmUnitOfWork } from '../../../src/ledger/infrastructure/persistence/unit-of-work/typeorm-unit-of-work.js';

import { ListTransactionsUseCase } from '../../../src/ledger/application/use-cases/list-transactions.use-case.js';

import { Money } from '../../../src/shared/domain/value-objects/money.js';

import { Currency } from '../../../src/shared/domain/enums/currency.enum.js';

describe('ListTransactionsUseCase - Integración', () => {
  let dataSource: DataSource;

  let userRepository: TypeOrmUserRepository;

  let accountRepository: TypeOrmAccountRepository;

  let transactionRepository: TypeOrmTransactionRepository;

  let unitOfWork: TypeOrmUnitOfWork;

  let useCase: ListTransactionsUseCase;

  let user: User;

  let account: Account;

  beforeAll(async () => {
    dataSource = createTestDataSource();

    await dataSource.initialize();

    await dataSource.runMigrations();

    userRepository = new TypeOrmUserRepository(
      dataSource.getRepository(UserOrmEntity),
    );

    accountRepository = new TypeOrmAccountRepository(
      dataSource.getRepository(AccountOrmEntity),
    );

    transactionRepository =
      new TypeOrmTransactionRepository(
        dataSource.getRepository(TransactionOrmEntity),
      );

    unitOfWork = new TypeOrmUnitOfWork(
      dataSource,
    );

    useCase = new ListTransactionsUseCase(
      accountRepository,
      transactionRepository,
    );
  });

  beforeEach(async () => {
    user = User.create({
      email: `${randomUUID()}@example.com`,
      passwordHash: 'simulated-password-hash',
    });

    await userRepository.save(user);

    account = Account.create({
      userId: user.id,
      accountNumber: randomUUID()
        .replaceAll('-', '')
        .slice(0, 20),
      type: AccountType.SAVINGS,
      currency: Currency.DOP,
    });

    await accountRepository.save(account);
  });

  afterEach(async () => {
    if (!dataSource?.isInitialized || !user) {
      return;
    }

    const accounts =
      await accountRepository.findByUserId(user.id);

    for (const currentAccount of accounts) {
      await dataSource
        .getRepository(TransactionOrmEntity)
        .delete({
          accountId: currentAccount.id,
        });

      await dataSource
        .getRepository(AccountOrmEntity)
        .delete({
          id: currentAccount.id,
        });
    }

    await dataSource
      .getRepository(UserOrmEntity)
      .delete({
        id: user.id,
      });
  });

  afterAll(async () => {
    if (dataSource?.isInitialized) {
      await dataSource.destroy();
    }
  });

  // Construye un importe en pesos dominicanos.
  function money(amount: bigint): Money {
    return Money.fromMinorUnits(
      amount,
      Currency.DOP,
    );
  }

  // Construye movimientos históricos con fechas controladas.
  async function seedTransactions(
    accountId: string,
  ): Promise<Transaction[]> {
    const movements = [
      {
        type: TransactionType.CREDIT,
        amount: 100000n,
        date: '2026-01-01T12:00:00Z',
        description: 'Depósito inicial',
      },
      {
        type: TransactionType.DEBIT,
        amount: 20000n,
        date: '2026-01-05T12:00:00Z',
        description: 'Retiro bancario',
      },
      {
        type: TransactionType.CREDIT,
        amount: 50000n,
        date: '2026-01-10T12:00:00Z',
        description: 'Segundo depósito',
      },
      {
        type: TransactionType.DEBIT,
        amount: 30000n,
        date: '2026-01-15T12:00:00Z',
        description: 'Segundo retiro',
      },
      {
        type: TransactionType.CREDIT,
        amount: 40000n,
        date: '2026-02-01T12:00:00Z',
        description: 'Tercer depósito',
      },
    ];

    return unitOfWork.execute(
      async ({ accounts, transactions }) => {
        const currentAccount =
          await accounts.findByIdForUpdate(
            accountId,
          );

        if (!currentAccount) {
          throw new Error(
            'La cuenta de prueba no existe',
          );
        }

        const createdTransactions: Transaction[] = [];

        for (const movement of movements) {
          const amount = money(movement.amount);

          const balanceBefore =
            currentAccount.balance;

          if (
            movement.type === TransactionType.CREDIT
          ) {
            currentAccount.credit(amount);
          } else {
            currentAccount.debit(amount);
          }

          const transaction = Transaction.rehydrate({
            id: randomUUID(),
            accountId: currentAccount.id,
            type: movement.type,
            amount,
            balanceBefore,
            balanceAfter: currentAccount.balance,
            description: movement.description,
            idempotencyKey: randomUUID(),
            createdAt: new Date(movement.date),
          });

          await transactions.append(transaction);

          createdTransactions.push(transaction);
        }

        await accounts.save(currentAccount);

        return createdTransactions;
      },
    );
  }

  it('debe recuperar todos los movimientos ordenados del más reciente al más antiguo', async () => {
    const transactions = await seedTransactions(
      account.id,
    );

    const result = await useCase.execute({
      userId: user.id,
      accountId: account.id,
    });

    expect(result.total).toBe(5);

    expect(result.items).toHaveLength(5);

    expect(result.page).toBe(1);

    expect(result.limit).toBe(20);

    expect(result.totalPages).toBe(1);

    expect(
      result.items.map((transaction) => transaction.id),
    ).toEqual(
      [...transactions]
        .reverse()
        .map((transaction) => transaction.id),
    );
  });

  it('debe filtrar únicamente los movimientos de crédito', async () => {
    await seedTransactions(account.id);

    const result = await useCase.execute({
      userId: user.id,
      accountId: account.id,
      type: TransactionType.CREDIT,
    });

    expect(result.total).toBe(3);

    expect(
      result.items.every(
        (transaction) => transaction.isCredit(),
      ),
    ).toBe(true);
  });

  it('debe filtrar únicamente los movimientos de débito', async () => {
    await seedTransactions(account.id);

    const result = await useCase.execute({
      userId: user.id,
      accountId: account.id,
      type: TransactionType.DEBIT,
    });

    expect(result.total).toBe(2);

    expect(
      result.items.every(
        (transaction) => transaction.isDebit(),
      ),
    ).toBe(true);
  });

  it('debe filtrar los movimientos por un rango de fechas inclusivo', async () => {
    await seedTransactions(account.id);

    const result = await useCase.execute({
      userId: user.id,
      accountId: account.id,
      from: new Date('2026-01-05T12:00:00Z'),
      to: new Date('2026-01-15T12:00:00Z'),
    });

    expect(result.total).toBe(3);

    expect(
      result.items.map(
        (transaction) => transaction.description,
      ),
    ).toEqual([
      'Segundo retiro',
      'Segundo depósito',
      'Retiro bancario',
    ]);
  });

  it('debe combinar los filtros de fecha y tipo', async () => {
    await seedTransactions(account.id);

    const result = await useCase.execute({
      userId: user.id,
      accountId: account.id,
      type: TransactionType.CREDIT,
      from: new Date('2026-01-01T00:00:00Z'),
      to: new Date('2026-01-31T23:59:59Z'),
    });

    expect(result.total).toBe(2);

    expect(
      result.items.map(
        (transaction) => transaction.description,
      ),
    ).toEqual([
      'Segundo depósito',
      'Depósito inicial',
    ]);
  });

  it('debe paginar correctamente los movimientos', async () => {
    await seedTransactions(account.id);

    const firstPage = await useCase.execute({
      userId: user.id,
      accountId: account.id,
      page: 1,
      limit: 2,
    });

    const secondPage = await useCase.execute({
      userId: user.id,
      accountId: account.id,
      page: 2,
      limit: 2,
    });

    const thirdPage = await useCase.execute({
      userId: user.id,
      accountId: account.id,
      page: 3,
      limit: 2,
    });

    expect(firstPage.items).toHaveLength(2);

    expect(secondPage.items).toHaveLength(2);

    expect(thirdPage.items).toHaveLength(1);

    expect(firstPage.total).toBe(5);

    expect(secondPage.totalPages).toBe(3);

    expect(thirdPage.totalPages).toBe(3);

    const ids = [
      ...firstPage.items,
      ...secondPage.items,
      ...thirdPage.items,
    ].map((transaction) => transaction.id);

    expect(new Set(ids).size).toBe(5);
  });

  it('debe retornar una lista vacía cuando la página supera el total disponible', async () => {
    await seedTransactions(account.id);

    const result = await useCase.execute({
      userId: user.id,
      accountId: account.id,
      page: 10,
      limit: 2,
    });

    expect(result.items).toEqual([]);

    expect(result.total).toBe(5);

    expect(result.totalPages).toBe(3);

    expect(result.page).toBe(10);
  });

  it('debe retornar una lista vacía cuando la cuenta no tiene movimientos', async () => {
    const result = await useCase.execute({
      userId: user.id,
      accountId: account.id,
    });

    expect(result).toEqual({
      items: [],
      total: 0,
      page: 1,
      limit: 20,
      totalPages: 0,
    });
  });

  it('debe impedir consultar movimientos de una cuenta ajena', async () => {
    await seedTransactions(account.id);

    await expect(
      useCase.execute({
        userId: randomUUID(),
        accountId: account.id,
      }),
    ).rejects.toThrow(AccountNotFoundError);
  });

  it('debe rechazar la consulta de una cuenta inexistente', async () => {
    await expect(
      useCase.execute({
        userId: user.id,
        accountId: randomUUID(),
      }),
    ).rejects.toThrow(AccountNotFoundError);
  });

  it('debe aislar los movimientos pertenecientes a cuentas diferentes', async () => {
    const secondAccount = Account.create({
      userId: user.id,
      accountNumber: randomUUID()
        .replaceAll('-', '')
        .slice(0, 20),
      type: AccountType.SAVINGS,
      currency: Currency.DOP,
    });

    await accountRepository.save(secondAccount);

    await seedTransactions(account.id);

    await seedTransactions(secondAccount.id);

    const result = await useCase.execute({
      userId: user.id,
      accountId: account.id,
    });

    expect(result.total).toBe(5);

    expect(
      result.items.every(
        (transaction) =>
          transaction.accountId === account.id,
      ),
    ).toBe(true);
  });
});