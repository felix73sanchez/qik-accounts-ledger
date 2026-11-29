import { Module } from '@nestjs/common';
import {
  TypeOrmModule,
  getRepositoryToken,
} from '@nestjs/typeorm';
import type { Repository } from 'typeorm';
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
    {
      provide: TRANSACTION_REPOSITORY,

      inject: [
        getRepositoryToken(TransactionOrmEntity),
      ],

      useFactory: (
        repository: Repository<TransactionOrmEntity>,
      ): TransactionRepository => {
        return new TypeOrmTransactionRepository(
          repository,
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