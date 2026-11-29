import { Module } from '@nestjs/common';
import {
  TypeOrmModule,
  getRepositoryToken,
  getDataSourceToken,
} from '@nestjs/typeorm';
import type { DataSource, Repository } from 'typeorm';
import { RedisStringCache } from '../shared/infrastructure/cache/redis-string-cache.js';
import { CachedTransactionRepository } from './infrastructure/persistence/repositories/cached-transaction.repository.js';
import { AccountsModule } from '../accounts/accounts.module.js';
import {
  TRANSACTION_REPOSITORY,
  type TransactionRepository,
} from './application/repositories/transaction.repository.js';
import { UNIT_OF_WORK } from './application/ports/unit-of-work.port.js';
import { BALANCE_SUMMARY_READER } from './application/ports/balance-summary-reader.port.js';
import { TransactionOrmEntity } from './infrastructure/persistence/entities/transaction.orm-entity.js';
import { TypeOrmTransactionRepository } from './infrastructure/persistence/repositories/typeorm-transaction.repository.js';
import { TypeOrmUnitOfWork } from './infrastructure/persistence/unit-of-work/typeorm-unit-of-work.js';
import { TypeOrmBalanceSummaryReader } from './infrastructure/persistence/readers/typeorm-balance-summary.reader.js';
import { RegisterTransactionUseCase } from './application/use-cases/register-transaction.use-case.js';
import { ListTransactionsUseCase } from './application/use-cases/list-transactions.use-case.js';
import { BalanceSummaryUseCase } from './application/use-cases/balance-summary.use-case.js';

import { AuthModule } from '../auth/auth.module.js';
import { LedgerResolver } from './presentation/graphql/ledger.resolver.js';

@Module({
  imports: [
    AuthModule,
    AccountsModule,

    TypeOrmModule.forFeature([
      TransactionOrmEntity,
    ]),
  ],

  providers: [
    RedisStringCache,
    {
      provide: TRANSACTION_REPOSITORY,

      inject: [
        getRepositoryToken(TransactionOrmEntity),
        getDataSourceToken(),
        RedisStringCache,
      ],

      useFactory: (
        repository: Repository<TransactionOrmEntity>,
        dataSource: DataSource,
        cache: RedisStringCache,
      ): TransactionRepository => {
        return new CachedTransactionRepository(
          new TypeOrmTransactionRepository(repository),
          cache,
          async (id) => {
            const rows = await dataSource.query<{ userId: string; total: string }[]>(
              `SELECT a.user_id AS "userId", COUNT(t.id)::text AS total
                FROM accounts a LEFT JOIN transactions t ON t.account_id = a.id
                WHERE a.id = $1 GROUP BY a.user_id`,
              [id],
            );
            return rows[0];
          },
        );
      },
    },

    {
      provide: UNIT_OF_WORK,
      useClass: TypeOrmUnitOfWork,
    },

    {
      provide: BALANCE_SUMMARY_READER,
      useClass: TypeOrmBalanceSummaryReader,
    },

    RegisterTransactionUseCase,

    ListTransactionsUseCase,

    BalanceSummaryUseCase,
    LedgerResolver,
  ],

  exports: [
    TRANSACTION_REPOSITORY,

    UNIT_OF_WORK,

    RegisterTransactionUseCase,

    ListTransactionsUseCase,

    BalanceSummaryUseCase,
  ],
})
export class LedgerModule { }