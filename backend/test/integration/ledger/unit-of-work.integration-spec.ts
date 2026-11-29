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

import {
  QueryFailedError,
  type DataSource,
} from 'typeorm';

import { createTestDataSource } from '../setup/test-data-source.js';

import { User } from '../../../src/users/domain/entities/user.entity.js';

import { UserOrmEntity } from '../../../src/users/infrastructure/persistence/entities/user.orm-entity.js';

import { TypeOrmUserRepository } from '../../../src/users/infrastructure/persistence/repositories/typeorm-user.repository.js';

import { Account } from '../../../src/accounts/domain/entities/account.entity.js';

import { AccountType } from '../../../src/accounts/domain/enums/account-type.enum.js';

import { InsufficientFundsError } from '../../../src/accounts/domain/errors/insufficient-funds.error.js';

import { AccountOrmEntity } from '../../../src/accounts/infrastructure/persistence/entities/account.orm-entity.js';

import { TypeOrmAccountRepository } from '../../../src/accounts/infrastructure/persistence/repositories/typeorm-account.repository.js';

import { Transaction } from '../../../src/ledger/domain/entities/transaction.entity.js';

import { TransactionType } from '../../../src/ledger/domain/enums/transaction-type.enum.js';

import { TransactionOrmEntity } from '../../../src/ledger/infrastructure/persistence/entities/transaction.orm-entity.js';

import { TypeOrmTransactionRepository } from '../../../src/ledger/infrastructure/persistence/repositories/typeorm-transaction.repository.js';

import { TypeOrmUnitOfWork } from '../../../src/ledger/infrastructure/persistence/unit-of-work/typeorm-unit-of-work.js';

import { RegisterTransactionUseCase } from '../../../src/ledger/application/use-cases/register-transaction.use-case.js';

import { IdempotencyConflictError } from '../../../src/ledger/application/errors/idempotency-conflict.error.js';

import { Money } from '../../../src/shared/domain/value-objects/money.js';

import { Currency } from '../../../src/shared/domain/enums/currency.enum.js';

describe('TypeOrmUnitOfWork - Integración', () => {
  let dataSource: DataSource;

  let unitOfWork: TypeOrmUnitOfWork;

  let registerTransactionUseCase: RegisterTransactionUseCase;

  let userRepository: TypeOrmUserRepository;

  let accountRepository: TypeOrmAccountRepository;

  let transactionRepository: TypeOrmTransactionRepository;

  let user: User;

  let account: Account;

  beforeAll(async () => {
    dataSource = createTestDataSource();

    await dataSource.initialize();

    // Aplica las migraciones pendientes en la base de pruebas.
    await dataSource.runMigrations();

    unitOfWork = new TypeOrmUnitOfWork(dataSource);

    registerTransactionUseCase =
      new RegisterTransactionUseCase(unitOfWork);

    userRepository = new TypeOrmUserRepository(
      dataSource.getRepository(UserOrmEntity),
    );

    accountRepository = new TypeOrmAccountRepository(
      dataSource.getRepository(AccountOrmEntity),
    );

    transactionRepository = new TypeOrmTransactionRepository(
      dataSource.getRepository(TransactionOrmEntity),
    );
  });

  beforeEach(async () => {
    // Crea un usuario independiente para cada prueba.
    user = User.create({
      email: `${randomUUID()}@example.com`,
      passwordHash: 'simulated-password-hash',
    });

    await userRepository.save(user);

    // Crea una cuenta bancaria asociada al usuario.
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

    // Recupera todas las cuentas creadas para el usuario de prueba.
    const accounts = await accountRepository.findByUserId(user.id);

    // Respeta el orden de eliminación de las claves foráneas.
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
    // Libera las conexiones utilizadas por las pruebas.
    if (dataSource?.isInitialized) {
      await dataSource.destroy();
    }
  });

  // Construye un importe monetario en pesos dominicanos.
  function money(amount: bigint): Money {
    return Money.fromMinorUnits(amount, Currency.DOP);
  }

  // Ejecuta el caso de uso real con el contexto del usuario.
  function registerTransaction(
    accountId: string,
    type: TransactionType,
    amount: Money,
    idempotencyKey: string = randomUUID(),
  ): Promise<Transaction> {
    return registerTransactionUseCase.execute({
      userId: user.id,
      accountId,
      type,
      amount,
      description: 'Movimiento de prueba',
      idempotencyKey,
    });
  }

  // Recupera los movimientos persistidos de una cuenta.
  function getMovements(accountId: string) {
    return transactionRepository.findByAccountId({
      accountId,
      page: 1,
      limit: 20,
    });
  }

  describe('Atomicidad de movimientos', () => {
    it('debe persistir el saldo y el movimiento de forma atómica', async () => {
      const transaction = await registerTransaction(
        account.id,
        TransactionType.CREDIT,
        money(100000n),
      );

      const persistedAccount =
        await accountRepository.findById(account.id);

      const persistedTransaction =
        await transactionRepository.findById(
          transaction.id,
        );

      expect(persistedAccount).not.toBeNull();

      expect(persistedAccount?.balance.amount).toBe(100000n);

      expect(persistedTransaction).not.toBeNull();

      expect(persistedTransaction?.amount.amount).toBe(100000n);

      expect(persistedTransaction?.balanceBefore.amount).toBe(0n);

      expect(persistedTransaction?.balanceAfter.amount).toBe(100000n);

      expect(persistedTransaction?.idempotencyKey).toBe(
        transaction.idempotencyKey,
      );
    });

    it('debe revertir el saldo cuando ocurre un error de aplicación', async () => {
      await expect(
        unitOfWork.execute(async ({ accounts }) => {
          const currentAccount =
            await accounts.findByIdForUpdate(account.id);

          if (!currentAccount) {
            throw new Error('La cuenta no existe');
          }

          currentAccount.credit(money(50000n));

          await accounts.save(currentAccount);

          // Provoca un rollback después de modificar el saldo.
          throw new Error('Error simulado de aplicación');
        }),
      ).rejects.toThrow('Error simulado de aplicación');

      const persistedAccount =
        await accountRepository.findById(account.id);

      expect(persistedAccount?.balance.amount).toBe(0n);
    });

    it('debe revertir el saldo y los movimientos ante una clave primaria duplicada', async () => {
      await expect(
        unitOfWork.execute(
          async ({ accounts, transactions }) => {
            const currentAccount =
              await accounts.findByIdForUpdate(account.id);

            if (!currentAccount) {
              throw new Error('La cuenta no existe');
            }

            const amount = money(50000n);

            const balanceBefore = currentAccount.balance;

            currentAccount.credit(amount);

            const transaction = Transaction.create({
              accountId: currentAccount.id,
              type: TransactionType.CREDIT,
              amount,
              balanceBefore,
              balanceAfter: currentAccount.balance,
              description: 'Depósito de prueba',
              idempotencyKey: randomUUID(),
            });

            await accounts.save(currentAccount);

            await transactions.append(transaction);

            // Conserva el identificador, pero cambia la clave de idempotencia.
            const duplicate = Transaction.rehydrate({
              id: transaction.id,
              accountId: transaction.accountId,
              type: transaction.type,
              amount: transaction.amount,
              balanceBefore: transaction.balanceBefore,
              balanceAfter: transaction.balanceAfter,
              description: transaction.description,
              idempotencyKey: randomUUID(),
              createdAt: transaction.createdAt,
            });

            // Provoca exclusivamente una violación de clave primaria.
            await transactions.append(duplicate);
          },
        ),
      ).rejects.toMatchObject({
        driverError: {
          code: '23505',
        },
      });

      const persistedAccount =
        await accountRepository.findById(account.id);

      const movements = await getMovements(account.id);

      expect(persistedAccount?.balance.amount).toBe(0n);

      expect(movements.total).toBe(0);

      expect(movements.items).toEqual([]);
    });
  });

  describe('Concurrencia de operaciones financieras', () => {
    it('debe permitir un solo débito cuando dos operaciones concurrentes superan el saldo disponible', async () => {
      await registerTransaction(
        account.id,
        TransactionType.CREDIT,
        money(100000n),
      );

      const amount = money(80000n);

      const results = await Promise.allSettled([
        registerTransaction(
          account.id,
          TransactionType.DEBIT,
          amount,
        ),

        registerTransaction(
          account.id,
          TransactionType.DEBIT,
          amount,
        ),
      ]);

      const successful = results.filter(
        (result) => result.status === 'fulfilled',
      );

      const failed = results.filter(
        (result) => result.status === 'rejected',
      );

      expect(successful).toHaveLength(1);

      expect(failed).toHaveLength(1);

      expect(failed[0]?.reason).toBeInstanceOf(
        InsufficientFundsError,
      );

      const persistedAccount =
        await accountRepository.findById(account.id);

      const movements = await getMovements(account.id);

      expect(persistedAccount?.balance.amount).toBe(20000n);

      expect(movements.total).toBe(2);

      const debits = movements.items.filter(
        (transaction) => transaction.isDebit(),
      );

      expect(debits).toHaveLength(1);
    });
  });

  describe('Integridad referencial', () => {
    it('debe rechazar una cuenta asociada a un usuario inexistente', async () => {
      const invalidAccount = Account.create({
        userId: randomUUID(),
        accountNumber: randomUUID()
          .replaceAll('-', '')
          .slice(0, 20),
        type: AccountType.SAVINGS,
        currency: Currency.DOP,
      });

      await expect(
        accountRepository.save(invalidAccount),
      ).rejects.toMatchObject({
        driverError: {
          code: '23503',
        },
      });

      const persistedAccount =
        await accountRepository.findById(invalidAccount.id);

      expect(persistedAccount).toBeNull();
    });
  });

  describe('Idempotencia de operaciones financieras', () => {
    it('debe procesar una sola vez una solicitud repetida', async () => {
      const idempotencyKey = randomUUID();

      const amount = money(50000n);

      const first = await registerTransaction(
        account.id,
        TransactionType.CREDIT,
        amount,
        idempotencyKey,
      );

      const second = await registerTransaction(
        account.id,
        TransactionType.CREDIT,
        amount,
        idempotencyKey,
      );

      expect(first.id).toBe(second.id);

      expect(first.idempotencyKey).toBe(
        second.idempotencyKey,
      );

      const persistedAccount =
        await accountRepository.findById(account.id);

      const movements = await getMovements(account.id);

      expect(persistedAccount?.balance.amount).toBe(50000n);

      expect(movements.total).toBe(1);
    });

    it('debe procesar una sola vez dos solicitudes concurrentes con la misma clave', async () => {
      const idempotencyKey = randomUUID();

      const amount = money(50000n);

      const [first, second] = await Promise.all([
        registerTransaction(
          account.id,
          TransactionType.CREDIT,
          amount,
          idempotencyKey,
        ),

        registerTransaction(
          account.id,
          TransactionType.CREDIT,
          amount,
          idempotencyKey,
        ),
      ]);

      expect(first.id).toBe(second.id);

      const persistedAccount =
        await accountRepository.findById(account.id);

      const movements = await getMovements(account.id);

      expect(persistedAccount?.balance.amount).toBe(50000n);

      expect(movements.total).toBe(1);
    });

    it('debe rechazar una clave reutilizada con un importe diferente', async () => {
      const idempotencyKey = randomUUID();

      await registerTransaction(
        account.id,
        TransactionType.CREDIT,
        money(50000n),
        idempotencyKey,
      );

      await expect(
        registerTransaction(
          account.id,
          TransactionType.CREDIT,
          money(70000n),
          idempotencyKey,
        ),
      ).rejects.toThrow(IdempotencyConflictError);

      const persistedAccount =
        await accountRepository.findById(account.id);

      const movements = await getMovements(account.id);

      expect(persistedAccount?.balance.amount).toBe(50000n);

      expect(movements.total).toBe(1);
    });

    it('debe permitir reutilizar una misma clave en cuentas diferentes', async () => {
      const secondAccount = Account.create({
        userId: user.id,
        accountNumber: randomUUID()
          .replaceAll('-', '')
          .slice(0, 20),
        type: AccountType.SAVINGS,
        currency: Currency.DOP,
      });

      await accountRepository.save(secondAccount);

      const idempotencyKey = randomUUID();

      const first = await registerTransaction(
        account.id,
        TransactionType.CREDIT,
        money(50000n),
        idempotencyKey,
      );

      const second = await registerTransaction(
        secondAccount.id,
        TransactionType.CREDIT,
        money(50000n),
        idempotencyKey,
      );

      expect(first.id).not.toBe(second.id);

      expect(first.idempotencyKey).toBe(
        second.idempotencyKey,
      );

      const firstAccount =
        await accountRepository.findById(account.id);

      const persistedSecondAccount =
        await accountRepository.findById(secondAccount.id);

      expect(firstAccount?.balance.amount).toBe(50000n);

      expect(persistedSecondAccount?.balance.amount).toBe(
        50000n,
      );

      expect((await getMovements(account.id)).total).toBe(1);

      expect(
        (await getMovements(secondAccount.id)).total,
      ).toBe(1);
    });

    it('debe impedir claves duplicadas mediante el índice único de PostgreSQL', async () => {
      const idempotencyKey = randomUUID();

      const original = await registerTransaction(
        account.id,
        TransactionType.CREDIT,
        money(50000n),
        idempotencyKey,
      );

      // Construye otro movimiento con un identificador diferente,
      // pero reutilizando la misma clave de idempotencia.
      const duplicate = Transaction.create({
        accountId: account.id,
        type: TransactionType.CREDIT,
        amount: money(50000n),
        balanceBefore: money(50000n),
        balanceAfter: money(100000n),
        description: 'Movimiento duplicado',
        idempotencyKey,
      });

      expect(duplicate.id).not.toBe(original.id);

      // Intenta insertar directamente para comprobar la restricción
      // sin pasar por las validaciones del caso de uso.
      const error: unknown = await transactionRepository
        .append(duplicate)
        .then(
          () => null,
          (reason: unknown) => reason,
        );

      expect(error).toBeInstanceOf(QueryFailedError);

      expect(error).toMatchObject({
        driverError: {
          code: '23505',
          constraint: 'uq_transactions_account_idempotency',
        },
      });

      const persistedAccount =
        await accountRepository.findById(account.id);

      const movements = await getMovements(account.id);

      expect(persistedAccount?.balance.amount).toBe(50000n);

      expect(movements.total).toBe(1);
    });
  });
});