import { Module } from '@nestjs/common';

import {
  TypeOrmModule,
  getRepositoryToken,
} from '@nestjs/typeorm';

import type { Repository } from 'typeorm';

import {
  USER_REPOSITORY,
  type UserRepository,
} from './domain/repositories/user.repository.js';

import { UserOrmEntity } from './infrastructure/persistence/entities/user.orm-entity.js';

import { TypeOrmUserRepository } from './infrastructure/persistence/repositories/typeorm-user.repository.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([UserOrmEntity]),
  ],

  providers: [
    {
      provide: USER_REPOSITORY,
      inject: [
        getRepositoryToken(UserOrmEntity),
      ],
      useFactory: (
        repository: Repository<UserOrmEntity>,
      ): UserRepository => {
        return new TypeOrmUserRepository(repository);
      },
    },
  ],

  exports: [
    USER_REPOSITORY,
  ],
})
export class UsersModule {}