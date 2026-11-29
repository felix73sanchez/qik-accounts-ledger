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

import { TransactionType } from '../../../src/ledger/domain/enums/transaction-type.enum.js';

import { TransactionOrmEntity } from '../../../src/ledger/infrastructure/persistence/entities/transaction.orm-entity.js';

import { TypeOrmUnitOfWork } from '../../../src/ledger/infrastructure/persistence/unit-of-work/typeorm-unit-of-work.js';

import { TypeOrmBalanceSummaryReader } from '../../../src/ledger/infrastructure/persistence/readers/typeorm-balance-summary.reader.js';

import { RegisterTransactionUseCase } from '../../../src/ledger/application/use-cases/register-transaction.use-case.js';

import { BalanceSummaryUseCase } from '../../../src/ledger/application/use-cases/balance-summary.use-case.js';

import { Money } from '../../../src/shared/domain/value-objects/money.js';

import { Currency } from '../../../src/shared/domain/enums/currency.enum.js';

describe('BalanceSummaryUseCase - Integración', () => {
  let dataSource: DataSource;

  let userRepository: TypeOrmUserRepository;

  let accountRepository: TypeOrmAccountRepository;

  let registerTransactionUseCase: RegisterTransactionUseCase;

  let balanceSummaryUseCase: BalanceSummaryUseCase;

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

    const unitOfWork = new TypeOrmUnitOfWork(
      dataSource,
    );

    registerTransactionUseCase =
      new RegisterTransactionUseCase(unitOfWork);

    const reader =
      new TypeOrmBalanceSummaryReader(dataSource);

    balanceSummaryUseCase =
      new BalanceSummaryUseCase(reader);
  });

  // Crea una cuenta independiente para el usuario.
  async function createAccount(
    currency: Currency = Currency.DOP,
  ): Promise<Account> {
    const newAccount = Account.create({
      userId: user.id,

      accountNumber: randomUUID()
        .replaceAll('-', '')
        .slice(0, 20),

      type: AccountType.SAVINGS,

      currency,
    });

    await accountRepository.save(newAccount);

    return newAccount;
  }

  beforeEach(async () => {
    user = User.create({
      email: `${randomUUID()}@example.com`,
      passwordHash: 'simulated-password-hash',
    });

    await userRepository.save(user);

    account = await createAccount();
  });

  afterEach(async () => {
    if (!dataSource?.isInitialized || !user) {
      return;
    }

    const accounts =
      await accountRepository.findByUserId(user.id);

    // Elimina los datos respetando las claves foráneas.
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

  // Registra un movimiento utilizando el caso de uso real.
  function registerTransaction(
    currentAccount: Account,
    type: TransactionType,
    amount: bigint,
    idempotencyKey: string = randomUUID(),
  ) {
    return registerTransactionUseCase.execute({
      userId: user.id,

      accountId: currentAccount.id,

      type,

      amount: Money.fromMinorUnits(
        amount,
        currentAccount.currency,
      ),

      description: 'Movimiento de prueba',

      idempotencyKey,
    });
  }

  // Recupera el resumen financiero de una cuenta.
  function getSummary(
    currentAccount: Account = account,
  ) {
    return balanceSummaryUseCase.execute({
      userId: user.id,
      accountId: currentAccount.id,
    });
  }

  it('debe retornar valores en cero para una cuenta sin movimientos', async () => {
    const result = await getSummary();

    expect(result.accountId).toBe(account.id);

    expect(result.balance.amount).toBe(0n);

    expect(result.totalCredits.amount).toBe(0n);

    expect(result.totalDebits.amount).toBe(0n);
  });

  it('debe calcular el total de créditos de una cuenta', async () => {
    await registerTransaction(
      account,
      TransactionType.CREDIT,
      100000n,
    );

    await registerTransaction(
      account,
      TransactionType.CREDIT,
      50000n,
    );

    const result = await getSummary();

    expect(result.balance.amount).toBe(
      150000n,
    );

    expect(result.totalCredits.amount).toBe(
      150000n,
    );

    expect(result.totalDebits.amount).toBe(0n);
  });

  it('debe calcular correctamente los créditos y débitos acumulados', async () => {
    await registerTransaction(
      account,
      TransactionType.CREDIT,
      100000n,
    );

    await registerTransaction(
      account,
      TransactionType.DEBIT,
      20000n,
    );

    await registerTransaction(
      account,
      TransactionType.CREDIT,
      50000n,
    );

    await registerTransaction(
      account,
      TransactionType.DEBIT,
      30000n,
    );

    await registerTransaction(
      account,
      TransactionType.CREDIT,
      40000n,
    );

    const result = await getSummary();

    expect(result.balance.amount).toBe(
      140000n,
    );

    expect(result.totalCredits.amount).toBe(
      190000n,
    );

    expect(result.totalDebits.amount).toBe(
      50000n,
    );

    expect(
      result.totalCredits.subtract(
        result.totalDebits,
      ).equals(result.balance),
    ).toBe(true);
  });

  it('debe retornar saldo cero cuando se retira la totalidad de los fondos', async () => {
    await registerTransaction(
      account,
      TransactionType.CREDIT,
      100000n,
    );

    await registerTransaction(
      account,
      TransactionType.DEBIT,
      100000n,
    );

    const result = await getSummary();

    expect(result.balance.amount).toBe(0n);

    expect(result.totalCredits.amount).toBe(
      100000n,
    );

    expect(result.totalDebits.amount).toBe(
      100000n,
    );
  });

  it('debe aislar los totales pertenecientes a cuentas diferentes', async () => {
    const secondAccount = await createAccount();

    await registerTransaction(
      account,
      TransactionType.CREDIT,
      100000n,
    );

    await registerTransaction(
      secondAccount,
      TransactionType.CREDIT,
      500000n,
    );

    const firstSummary = await getSummary();

    const secondSummary = await getSummary(
      secondAccount,
    );

    expect(firstSummary.totalCredits.amount).toBe(
      100000n,
    );

    expect(secondSummary.totalCredits.amount).toBe(
      500000n,
    );
  });

  it('debe conservar la moneda de una cuenta en dólares', async () => {
    const usdAccount = await createAccount(
      Currency.USD,
    );

    await registerTransaction(
      usdAccount,
      TransactionType.CREDIT,
      50000n,
    );

    const result = await getSummary(usdAccount);

    expect(result.balance.currency).toBe(
      Currency.USD,
    );

    expect(result.totalCredits.currency).toBe(
      Currency.USD,
    );

    expect(result.totalDebits.currency).toBe(
      Currency.USD,
    );

    expect(result.balance.amount).toBe(50000n);
  });

  it('debe impedir consultar el resumen de una cuenta ajena', async () => {
    await registerTransaction(
      account,
      TransactionType.CREDIT,
      100000n,
    );

    await expect(
      balanceSummaryUseCase.execute({
        userId: randomUUID(),
        accountId: account.id,
      }),
    ).rejects.toThrow(AccountNotFoundError);
  });

  it('debe rechazar una cuenta inexistente', async () => {
    await expect(
      balanceSummaryUseCase.execute({
        userId: user.id,
        accountId: randomUUID(),
      }),
    ).rejects.toThrow(AccountNotFoundError);
  });

  it('debe excluir movimientos duplicados del resumen financiero', async () => {
    const idempotencyKey = randomUUID();

    await registerTransaction(
      account,
      TransactionType.CREDIT,
      100000n,
      idempotencyKey,
    );

    await registerTransaction(
      account,
      TransactionType.CREDIT,
      100000n,
      idempotencyKey,
    );

    const result = await getSummary();

    expect(result.balance.amount).toBe(
      100000n,
    );

    expect(result.totalCredits.amount).toBe(
      100000n,
    );
  });

  it('debe conservar la precisión de importes monetarios grandes', async () => {
    const amount = 9007199254740993n;

    await registerTransaction(
      account,
      TransactionType.CREDIT,
      amount,
    );

    const result = await getSummary();

    expect(result.balance.amount).toBe(amount);

    expect(result.totalCredits.amount).toBe(
      amount,
    );
  });

  it('debe mantener un resumen consistente durante créditos concurrentes', async () => {
    const credits = Array.from(
      { length: 10 },
      () =>
        registerTransaction(
          account,
          TransactionType.CREDIT,
          10000n,
        ),
    );

    const reads = Array.from(
      { length: 5 },
      () => getSummary(),
    );

    const [, summaries] = await Promise.all([
      Promise.all(credits),
      Promise.all(reads),
    ]);

    // Cada lectura debe observar un estado consistente.
    for (const summary of summaries) {
      expect(
        summary.totalCredits.subtract(
          summary.totalDebits,
        ).equals(summary.balance),
      ).toBe(true);
    }

    const finalSummary = await getSummary();

    expect(finalSummary.balance.amount).toBe(
      100000n,
    );

    expect(finalSummary.totalCredits.amount).toBe(
      100000n,
    );

    expect(finalSummary.totalDebits.amount).toBe(
      0n,
    );
  });
});