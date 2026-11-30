import { gql, type TypedDocumentNode } from '@apollo/client';

import type { Currency } from '@/shared/types/currency.js';

interface AccountSummary {
  id: string;
  accountNumber: string;
  currency: Currency;
  balance: string;
  type: string;
  status: string;
}

export const accountsQuery: TypedDocumentNode<
  { accounts: AccountSummary[] },
  Record<string, never>
> = gql`
  query ListAccounts {
    accounts {
      id
      accountNumber
      currency
      balance
      type
      status
    }
  }
`;
