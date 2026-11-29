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
import { Money } from '../../../src/shared/domain/value-objects/money.js';
import { Currency } from '../../../src/shared/domain/enums/currency.enum.js';
import { User } from '../../../src/users/domain/entities/user.entity.js';
import { UserOrmEntity } from '../../../src/users/infrastructure/persistence/entities/user.orm-entity.js';
import { TypeOrmUserRepository } from '../../../src/users/infrastructure/persistence/repositories/typeorm-user.repository.js';

describe('TypeOrmUnitOfWork - Integración', () => {
  let dataSource: DataSource;
  let unitOfWork: TypeOrmUnitOfWork;
  let accountRepository: TypeOrmAccountRepository;
  let transactionRepository: TypeOrmTransactionRepository;
  let account: Account;
  let user: User;
  let userRepository: TypeOrmUserRepository;

  beforeAll(async () => {
    dataSource = createTestDataSource();

    await dataSource.initialize();

    // Ejecuta las migraciones pendientes en la base de pruebas.
    await dataSource.runMigrations();

    unitOfWork = new TypeOrmUnitOfWork(dataSource);

    accountRepository = new TypeOrmAccountRepository(
      dataSource.getRepository(AccountOrmEntity),
    );

    transactionRepository = new TypeOrmTransactionRepository(
      dataSource.getRepository(TransactionOrmEntity),
    );

    userRepository = new TypeOrmUserRepository(
      dataSource.getRepository(UserOrmEntity),
);
  });

beforeEach(async () => {
  // Crea un usuario independiente para cada prueba.
  user = User.create({
    email: `${randomUUID()}@example.com`,
    passwordHash: 'simulated-password-hash',
  });

  await userRepository.save(user);

  // Crea una cuenta asociada al usuario existente.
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
  if (!dataSource?.isInitialized) {
    return;
  }

  if (account) {
    await dataSource
      .getRepository(TransactionOrmEntity)
      .delete({
        accountId: account.id,
      });

    await dataSource
      .getRepository(AccountOrmEntity)
      .delete({
        id: account.id,
      });
  }

  if (user) {
    await dataSource
      .getRepository(UserOrmEntity)
      .delete({
        id: user.id,
      });
  }
});

  afterAll(async () => {
    // Libera las conexiones utilizadas durante las pruebas.
    if (dataSource?.isInitialized) {
      await dataSource.destroy();
    }
  });

  // Aquí incorporaremos los casos de prueba
  function registerTransaction(
  accountId: string,
  type: TransactionType,
  amount: Money,
): Promise<Transaction> {
  return unitOfWork.execute(
    async ({ accounts, transactions }) => {
      const currentAccount =
        await accounts.findByIdForUpdate(accountId);

      if (!currentAccount) {
        throw new Error('La cuenta no existe');
      }

      const balanceBefore = currentAccount.balance;

      if (type === TransactionType.CREDIT) {
        currentAccount.credit(amount);
      } else {
        currentAccount.debit(amount);
      }

      const transaction = Transaction.create({
        accountId,
        type,
        amount,
        balanceBefore,
        balanceAfter: currentAccount.balance,
        description: 'Movimiento de prueba',
      });

      await accounts.save(currentAccount);

      await transactions.append(transaction);

      return transaction;
    },
  );
}

it('debe persistir el saldo y el movimiento de forma atómica', async () => {
  // Arrange
  const amount = Money.fromMinorUnits(
    100000n,
    Currency.DOP,
  );

  // Act
  const transaction = await registerTransaction(
    account.id,
    TransactionType.CREDIT,
    amount,
  );

  // Assert
  const persistedAccount =
    await accountRepository.findById(account.id);

  const persistedTransaction =
    await transactionRepository.findById(transaction.id);

  expect(persistedAccount).not.toBeNull();

  expect(persistedAccount?.balance.amount).toBe(100000n);

  expect(persistedTransaction).not.toBeNull();

  expect(persistedTransaction?.amount.amount).toBe(100000n);

  expect(persistedTransaction?.balanceBefore.amount).toBe(0n);

  expect(persistedTransaction?.balanceAfter.amount).toBe(100000n);
});

it('debe revertir el saldo cuando ocurre un error de aplicación', async () => {
  await expect(
    unitOfWork.execute(async ({ accounts }) => {
      const currentAccount =
        await accounts.findByIdForUpdate(account.id);

      if (!currentAccount) {
        throw new Error('La cuenta no existe');
      }

      currentAccount.credit(
        Money.fromMinorUnits(50000n, Currency.DOP),
      );

      // Persiste el cambio antes de provocar el error.
      await accounts.save(currentAccount);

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

        const amount = Money.fromMinorUnits(
          50000n,
          Currency.DOP,
        );

        const balanceBefore = currentAccount.balance;

        currentAccount.credit(amount);

        const transaction = Transaction.create({
          accountId: currentAccount.id,
          type: TransactionType.CREDIT,
          amount,
          balanceBefore,
          balanceAfter: currentAccount.balance,
          description: 'Depósito de prueba',
        });

        await accounts.save(currentAccount);

        // La primera inserción debe ser exitosa.
        await transactions.append(transaction);

        // La segunda inserción viola la clave primaria.
        await transactions.append(transaction);
      },
    ),
  ).rejects.toBeInstanceOf(QueryFailedError);

  const persistedAccount =
    await accountRepository.findById(account.id);

  const result =
    await transactionRepository.findByAccountId({
      accountId: account.id,
      page: 1,
      limit: 20,
    });

  expect(persistedAccount?.balance.amount).toBe(0n);

  expect(result.total).toBe(0);

  expect(result.items).toEqual([]);
});

it('debe permitir un solo débito cuando dos operaciones concurrentes superan el saldo disponible', async () => {
  // Prepara una cuenta con fondos suficientes para un solo débito.
  await registerTransaction(
    account.id,
    TransactionType.CREDIT,
    Money.fromMinorUnits(100000n, Currency.DOP),
  );

  const amount = Money.fromMinorUnits(
    80000n,
    Currency.DOP,
  );

  // Ejecuta dos débitos concurrentes sobre la misma cuenta.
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

  const movements =
    await transactionRepository.findByAccountId({
      accountId: account.id,
      page: 1,
      limit: 20,
    });

  expect(persistedAccount?.balance.amount).toBe(20000n);

  expect(movements.total).toBe(2);

  const debits = movements.items.filter(
    (transaction) => transaction.isDebit(),
  );

  expect(debits).toHaveLength(1);
});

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