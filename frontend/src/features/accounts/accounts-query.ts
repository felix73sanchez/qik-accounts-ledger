import { gql, type ApolloCache, type TypedDocumentNode } from '@apollo/client';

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

export const accountDetailsQuery: TypedDocumentNode<
  { account: AccountSummary & { createdAt: string } },
  { id: string }
> = gql`
  query AccountDetails($id: ID!) {
    account(id: $id) {
      id
      accountNumber
      currency
      balance
      type
      status
      createdAt
    }
  }
`;

export type AccountType = 'SAVINGS' | 'CHECKING';

export const createAccountMutation: TypedDocumentNode<
  { createAccount: AccountSummary },
  { input: { type: AccountType; currency: Currency } }
> = gql`
  mutation CreateAccount($input: CreateAccountInput!) {
    createAccount(input: $input) {
      id
      accountNumber
      currency
      balance
      type
      status
    }
  }
`;

export function addCreatedAccount(cache: ApolloCache, account: AccountSummary) {
  cache.updateQuery({ query: accountsQuery }, (existing) =>
    existing && !existing.accounts.some(({ id }) => id === account.id)
      ? { accounts: [account, ...existing.accounts] }
      : undefined,
  );
}
