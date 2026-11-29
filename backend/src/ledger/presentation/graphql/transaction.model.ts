import {
  Field,
  GraphQLISODateTime,
  ID,
  Int,
  ObjectType,
} from '@nestjs/graphql';

import '../../../shared/presentation/graphql/currency.enum.js';
import './transaction-type.enum.js';
import type { PaginatedResult } from '../../../shared/application/types/paginated-result.type.js';
import { Currency } from '../../../shared/domain/enums/currency.enum.js';
import type { BalanceSummary } from '../../application/models/balance-summary.model.js';
import type { Transaction } from '../../domain/entities/transaction.entity.js';
import { TransactionType } from '../../domain/enums/transaction-type.enum.js';

@ObjectType('Transaction')
export class TransactionModel {
  @Field(() => ID) id: string;
  @Field(() => ID) accountId: string;
  @Field(() => TransactionType) type: TransactionType;
  @Field(() => Currency) currency: Currency;
  @Field() amount: string;
  @Field() balanceBefore: string;
  @Field() balanceAfter: string;
  @Field() description: string;
  @Field(() => String, { nullable: true }) reference: string | null;
  @Field(() => ID) idempotencyKey: string;
  @Field(() => GraphQLISODateTime) createdAt: Date;
}

@ObjectType('PaginatedTransactions')
export class PaginatedTransactionsModel {
  @Field(() => [TransactionModel]) items: TransactionModel[];
  @Field(() => Int) total: number;
  @Field(() => Int) page: number;
  @Field(() => Int) limit: number;
  @Field(() => Int) totalPages: number;
}

@ObjectType('BalanceSummary')
export class BalanceSummaryModel {
  @Field(() => ID) accountId: string;
  @Field(() => Currency) currency: Currency;
  @Field() balance: string;
  @Field() totalCredits: string;
  @Field() totalDebits: string;
}

export function toTransactionModel(transaction: Transaction): TransactionModel {
  return {
    id: transaction.id,
    accountId: transaction.accountId,
    type: transaction.type,
    currency: transaction.amount.currency,
    amount: transaction.amount.amount.toString(),
    balanceBefore: transaction.balanceBefore.amount.toString(),
    balanceAfter: transaction.balanceAfter.amount.toString(),
    description: transaction.description,
    reference: transaction.reference,
    idempotencyKey: transaction.idempotencyKey,
    createdAt: transaction.createdAt,
  };
}

export function toPaginatedTransactionsModel(
  result: PaginatedResult<Transaction>,
): PaginatedTransactionsModel {
  return { ...result, items: result.items.map(toTransactionModel) };
}

export function toBalanceSummaryModel(
  summary: BalanceSummary,
): BalanceSummaryModel {
  return {
    accountId: summary.accountId,
    currency: summary.balance.currency,
    balance: summary.balance.amount.toString(),
    totalCredits: summary.totalCredits.amount.toString(),
    totalDebits: summary.totalDebits.amount.toString(),
  };
}
