import { Account } from '../entities/account.entity.js';

export const ACCOUNT_REPOSITORY = Symbol('ACCOUNT_REPOSITORY');

export interface AccountRepository {
  findById(id: string): Promise<Account | null>;

  findByUserId(userId: string): Promise<Account[]>;

  findByAccountNumber(
    accountNumber: string,
  ): Promise<Account | null>;

  existsByAccountNumber(
    accountNumber: string,
  ): Promise<boolean>;

  save(account: Account): Promise<void>;
}