import { gql, type TypedDocumentNode } from '@apollo/client';

import type { Currency } from '@/shared/types/currency.js';

interface FinancialSummary {
  accountId: string;
  currency: Currency;
  balance: string;
  totalCredits: string;
  totalDebits: string;
}

export const balanceSummaryQuery: TypedDocumentNode<
  { balanceSummary: FinancialSummary },
  { accountId: string }
> = gql`
  query FinancialBalanceSummary($accountId: ID!) {
    balanceSummary(accountId: $accountId) {
      accountId
      currency
      balance
      totalCredits
      totalDebits
    }
  }
`;
