import { Transaction } from '../../domain/entities/transaction.entity.js';
import { TransactionFilter } from '../../domain/types/transaction-filter.type.js';
import { PaginatedResult } from '../../../shared/application/types/paginated-result.type.js';

export const TRANSACTION_REPOSITORY = Symbol(
  'TRANSACTION_REPOSITORY',
);

export interface TransactionRepository {
  findById(id: string): Promise<Transaction | null>;

  findByAccountId(
    filter: TransactionFilter,
  ): Promise<PaginatedResult<Transaction>>;

  append(transaction: Transaction): Promise<void>;
}