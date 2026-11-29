import type { Money } from '../../../shared/domain/value-objects/money.js';

export interface BalanceSummary {
  readonly accountId: string;
  readonly balance: Money;
  readonly totalCredits: Money;
  readonly totalDebits: Money;
}