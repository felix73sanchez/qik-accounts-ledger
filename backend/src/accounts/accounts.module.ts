import { Module } from '@nestjs/common';
import {
  TypeOrmModule,
  getRepositoryToken,
} from '@nestjs/typeorm';

import type { Repository } from 'typeorm';

import {
  ACCOUNT_REPOSITORY,
  type AccountRepository,
} from './domain/repositories/account.repository.js';

import { AccountOrmEntity } from './infrastructure/persistence/entities/account.orm-entity.js';

import { TypeOrmAccountRepository } from './infrastructure/persistence/repositories/typeorm-account.repository.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([AccountOrmEntity]),
  ],

  providers: [
    {
      provide: ACCOUNT_REPOSITORY,

      inject: [
        getRepositoryToken(AccountOrmEntity),
      ],

      useFactory: (
        repository: Repository<AccountOrmEntity>,
      ): AccountRepository => {
        return new TypeOrmAccountRepository(repository);
      },
    },
  ],

  exports: [
    ACCOUNT_REPOSITORY,
  ],
})
export class AccountsModule {}