import { describe, expect, it, jest } from '@jest/globals';
import { Test } from '@nestjs/testing';

import { GraphqlAuthGuard } from '../../../auth/presentation/graphql/graphql-auth.guard.js';
import { Currency } from '../../../shared/domain/enums/currency.enum.js';
import { CreateAccountUseCase } from '../../application/use-cases/create-account.use-case.js';
import { GetAccountUseCase } from '../../application/use-cases/get-account.use-case.js';
import { ListAccountsUseCase } from '../../application/use-cases/list-accounts.use-case.js';
import { Account } from '../../domain/entities/account.entity.js';
import { AccountType } from '../../domain/enums/account-type.enum.js';
import { AccountsResolver } from './accounts.resolver.js';

describe('Resolver de cuentas', () => {
  it('usa únicamente la identidad autenticada al invocar los casos de uso', async () => {
    const userId = 'verified-owner';
    const input = { type: AccountType.SAVINGS, currency: Currency.DOP };
    const account = Account.create({
      ...input,
      userId,
      accountNumber: '1234567890',
    });
    const create = jest
      .fn<CreateAccountUseCase['execute']>()
      .mockResolvedValue(account);
    const list = jest
      .fn<ListAccountsUseCase['execute']>()
      .mockResolvedValue([account]);
    const get = jest
      .fn<GetAccountUseCase['execute']>()
      .mockResolvedValue(account);
    const module = await Test.createTestingModule({
      providers: [
        AccountsResolver,
        { provide: CreateAccountUseCase, useValue: { execute: create } },
        { provide: ListAccountsUseCase, useValue: { execute: list } },
        { provide: GetAccountUseCase, useValue: { execute: get } },
      ],
    })
      .overrideGuard(GraphqlAuthGuard)
      .useValue({ canActivate: () => true })
      .compile();
    try {
      const resolver = module.get(AccountsResolver);
      await expect(
        resolver.createAccount(input, { userId }),
      ).resolves.toMatchObject({ id: account.id, balance: '0' });
      await expect(resolver.accounts({ userId })).resolves.toHaveLength(1);
      await expect(
        resolver.account(account.id, { userId }),
      ).resolves.toMatchObject({ id: account.id });
      expect(create).toHaveBeenCalledWith({ ...input, userId });
      expect(list).toHaveBeenCalledWith(userId);
      expect(get).toHaveBeenCalledWith({ accountId: account.id, userId });
    } finally {
      await module.close();
    }
  });
});
