import { Inject, Injectable } from '@nestjs/common';

import {
  ACCOUNT_REPOSITORY,
  type AccountRepository,
} from '../../domain/repositories/account.repository.js';

import type { Account } from '../../domain/entities/account.entity.js';

import { AccountNotFoundError } from '../errors/account-not-found.error.js';

export interface GetAccountInput {
  accountId: string;
  userId: string;
}

@Injectable()
export class GetAccountUseCase {
  constructor(
    @Inject(ACCOUNT_REPOSITORY)
    private readonly accountRepository: AccountRepository,
  ) {}

  async execute(
    input: GetAccountInput,
  ): Promise<Account> {
    const account =
      await this.accountRepository.findById(
        input.accountId,
      );

    // Valida la existencia y propiedad de la cuenta.
    if (!account || account.userId !== input.userId) {
      throw new AccountNotFoundError();
    }

    return account;
  }
}