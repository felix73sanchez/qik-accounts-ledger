import { BadRequestException, ParseUUIDPipe, UseGuards } from '@nestjs/common';
import { Args, ID, Mutation, Query, Resolver } from '@nestjs/graphql';

import type { AuthenticatedUser } from '../../../auth/application/ports/token-service.port.js';
import { CurrentUser } from '../../../auth/presentation/graphql/current-user.decorator.js';
import { GraphqlAuthGuard } from '../../../auth/presentation/graphql/graphql-auth.guard.js';
import { BalanceSummaryUseCase } from '../../application/use-cases/balance-summary.use-case.js';
import { ListTransactionsUseCase } from '../../application/use-cases/list-transactions.use-case.js';
import { RegisterTransactionUseCase } from '../../application/use-cases/register-transaction.use-case.js';
import { ListTransactionsInput } from './list-transactions.input.js';
import {
  RegisterTransactionInput,
  toTransactionAmount,
} from './register-transaction.input.js';
import {
  BalanceSummaryModel,
  PaginatedTransactionsModel,
  TransactionModel,
  toBalanceSummaryModel,
  toPaginatedTransactionsModel,
  toTransactionModel,
} from './transaction.model.js';

@Resolver(() => TransactionModel)
@UseGuards(GraphqlAuthGuard)
export class LedgerResolver {
  constructor(
    private readonly registerTransactionUseCase: RegisterTransactionUseCase,
    private readonly listTransactionsUseCase: ListTransactionsUseCase,
    private readonly balanceSummaryUseCase: BalanceSummaryUseCase,
  ) {}

  @Mutation(() => TransactionModel)
  async registerTransaction(
    @Args('input') input: RegisterTransactionInput,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<TransactionModel> {
    return toTransactionModel(
      await this.registerTransactionUseCase.execute({
        userId: user.userId,
        accountId: input.accountId,
        type: input.type,
        amount: toTransactionAmount(input.amount, input.currency),
        description: input.description,
        reference: input.reference ?? undefined,
        idempotencyKey: input.idempotencyKey,
      }),
    );
  }

  @Query(() => PaginatedTransactionsModel)
  async transactions(
    @Args('input') input: ListTransactionsInput,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<PaginatedTransactionsModel> {
    return toPaginatedTransactionsModel(
      await this.listTransactionsUseCase.execute({
        userId: user.userId,
        accountId: input.accountId,
        type: input.type ?? undefined,
        from: input.from ?? undefined,
        to: input.to ?? undefined,
        page: input.page ?? undefined,
        limit: input.limit ?? undefined,
      }),
    );
  }

  @Query(() => BalanceSummaryModel)
  async balanceSummary(
    @Args(
      'accountId',
      { type: () => ID },
      new ParseUUIDPipe({
        version: '4',
        exceptionFactory: () =>
          new BadRequestException('El identificador de la cuenta no es válido'),
      }),
    )
    accountId: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<BalanceSummaryModel> {
    return toBalanceSummaryModel(
      await this.balanceSummaryUseCase.execute({
        userId: user.userId,
        accountId,
      }),
    );
  }
}
