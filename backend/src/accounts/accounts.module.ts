import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { AccountOrmEntity } from './infrastructure/persistence/entities/account.orm-entity.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([AccountOrmEntity]),
  ],
})
export class AccountsModule {}