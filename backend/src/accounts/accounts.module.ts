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
import { CreateAccountUseCase } from './application/use-cases/create-account.use-case.js';
import { ListAccountsUseCase } from './application/use-cases/list-accounts.use-case.js';
import { GetAccountUseCase } from './application/use-cases/get-account.use-case.js';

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

    CreateAccountUseCase,
    ListAccountsUseCase,
    GetAccountUseCase,
  ],

  exports: [
    ACCOUNT_REPOSITORY,
    CreateAccountUseCase,
    ListAccountsUseCase,
    GetAccountUseCase,
  ],
})
export class AccountsModule {}