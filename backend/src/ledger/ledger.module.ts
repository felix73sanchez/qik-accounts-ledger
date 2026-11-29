import { Module } from '@nestjs/common';

import {
  TypeOrmModule,
  getRepositoryToken,
} from '@nestjs/typeorm';

import type { Repository } from 'typeorm';

import {
  TRANSACTION_REPOSITORY,
  type TransactionRepository,
} from './application/repositories/transaction.repository.js';

import { TransactionOrmEntity } from './infrastructure/persistence/entities/transaction.orm-entity.js';

import { TypeOrmTransactionRepository } from './infrastructure/persistence/repositories/typeorm-transaction.repository.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([TransactionOrmEntity]),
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
        return new TypeOrmTransactionRepository(repository);
      },
    },
  ],

  exports: [
    TRANSACTION_REPOSITORY,
  ],
})
export class LedgerModule {}