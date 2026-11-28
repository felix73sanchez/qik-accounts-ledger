import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { TransactionOrmEntity } from './infrastructure/persistence/entities/transaction.orm-entity.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([TransactionOrmEntity]),
  ],
})
export class LedgerModule {}