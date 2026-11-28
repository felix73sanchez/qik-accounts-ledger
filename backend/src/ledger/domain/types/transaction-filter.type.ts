import { TransactionType } from '../enums/transaction-type.enum.js';

export interface TransactionFilter {
  accountId: string;
  type?: TransactionType;
  from?: Date;
  to?: Date;
  page: number;
  limit: number;
}