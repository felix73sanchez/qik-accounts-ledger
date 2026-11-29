import { randomInt } from 'node:crypto';

import { Inject, Injectable } from '@nestjs/common';

import {
  ACCOUNT_REPOSITORY,
  type AccountRepository,
} from '../../domain/repositories/account.repository.js';

import { Account } from '../../domain/entities/account.entity.js';

import type { AccountType } from '../../domain/enums/account-type.enum.js';

import type { Currency } from '../../../shared/domain/enums/currency.enum.js';

import { AccountNumberGenerationError } from '../errors/account-number-generation.error.js';

export interface CreateAccountInput {
  userId: string;
  type: AccountType;
  currency: Currency;
}

@Injectable()
export class CreateAccountUseCase {
  private static readonly MAX_GENERATION_ATTEMPTS = 5;

  constructor(
    @Inject(ACCOUNT_REPOSITORY)
    private readonly accountRepository: AccountRepository,
  ) {}

  async execute(
    input: CreateAccountInput,
  ): Promise<Account> {
    const accountNumber =
      await this.generateAccountNumber();

    const account = Account.create({
      userId: input.userId,
      accountNumber,
      type: input.type,
      currency: input.currency,
    });

    await this.accountRepository.save(account);

    return account;
  }

  // Genera un número de cuenta que no esté registrado.
  private async generateAccountNumber(): Promise<string> {
    for (
      let attempt = 0;
      attempt < CreateAccountUseCase.MAX_GENERATION_ATTEMPTS;
      attempt++
    ) {
      const accountNumber = randomInt(
        1_000_000_000,
        10_000_000_000,
      ).toString();

      const exists =
        await this.accountRepository.existsByAccountNumber(
          accountNumber,
        );

      if (!exists) {
        return accountNumber;
      }
    }

    throw new AccountNumberGenerationError();
  }
}