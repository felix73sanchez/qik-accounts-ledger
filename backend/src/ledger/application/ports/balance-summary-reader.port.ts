import type { BalanceSummary } from '../models/balance-summary.model.js';

export const BALANCE_SUMMARY_READER = Symbol(
  'BALANCE_SUMMARY_READER',
);

export interface BalanceSummaryReader {
  findByAccountId(
    accountId: string,
    userId: string,
  ): Promise<BalanceSummary | null>;
}