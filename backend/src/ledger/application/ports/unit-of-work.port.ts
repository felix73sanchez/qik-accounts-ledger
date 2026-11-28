import type { AccountRepository } from '../../../accounts/domain/repositories/account.repository.js';
import type { TransactionRepository } from '../repositories/transaction.repository.js';

export const UNIT_OF_WORK = Symbol('UNIT_OF_WORK');

export interface TransactionContext {
  readonly accounts: AccountRepository;
  readonly transactions: TransactionRepository;
}

export interface UnitOfWork {
  execute<T>(
    operation: (context: TransactionContext) => Promise<T>,
  ): Promise<T>;
}