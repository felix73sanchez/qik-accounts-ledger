import { BadRequestException, ParseUUIDPipe, UseGuards } from '@nestjs/common';
import { Args, ID, Mutation, Query, Resolver } from '@nestjs/graphql';

import type { AuthenticatedUser } from '../../../auth/application/ports/token-service.port.js';
import { CurrentUser } from '../../../auth/presentation/graphql/current-user.decorator.js';
import { GraphqlAuthGuard } from '../../../auth/presentation/graphql/graphql-auth.guard.js';
import { CreateAccountUseCase } from '../../application/use-cases/create-account.use-case.js';
import { GetAccountUseCase } from '../../application/use-cases/get-account.use-case.js';
import { ListAccountsUseCase } from '../../application/use-cases/list-accounts.use-case.js';
import { AccountModel, toAccountModel } from './account.model.js';
import { CreateAccountInput } from './create-account.input.js';

@Resolver(() => AccountModel)
@UseGuards(GraphqlAuthGuard)
export class AccountsResolver {
  constructor(
    private readonly createAccountUseCase: CreateAccountUseCase,
    private readonly listAccountsUseCase: ListAccountsUseCase,
    private readonly getAccountUseCase: GetAccountUseCase,
  ) {}

  @Mutation(() => AccountModel)
  async createAccount(
    @Args('input') input: CreateAccountInput,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<AccountModel> {
    const { type, currency } = input;
    return toAccountModel(
      await this.createAccountUseCase.execute({
        type,
        currency,
        userId: user.userId,
      }),
    );
  }

  @Query(() => [AccountModel])
  async accounts(
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<AccountModel[]> {
    return (await this.listAccountsUseCase.execute(user.userId)).map(
      toAccountModel,
    );
  }

  @Query(() => AccountModel)
  async account(
    @Args(
      'id',
      { type: () => ID },
      new ParseUUIDPipe({
        version: '4',
        exceptionFactory: () =>
          new BadRequestException('El identificador de la cuenta no es válido'),
      }),
    )
    id: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<AccountModel> {
    return toAccountModel(
      await this.getAccountUseCase.execute({
        accountId: id,
        userId: user.userId,
      }),
    );
  }
}
