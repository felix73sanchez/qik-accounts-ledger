import { gql, type TypedDocumentNode } from '@apollo/client';

import type { MovementType } from './movements.js';
import type { Currency } from '@/shared/types/currency.js';

export type HistoryType = 'ALL' | MovementType;

interface HistoryFilters {
  type?: MovementType;
  from?: string;
  to?: string;
}

function utcDay(value: string): string | undefined {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith('0000')) return;
  const date = new Date(`${value}T00:00:00.000Z`);
  if (Number.isFinite(date.getTime()) && date.toISOString().startsWith(value)) return value;
}

export function historyFilters(type: HistoryType, from: string, to: string): HistoryFilters | null {
  const start = from.trim();
  const end = to.trim();
  if ((start && !utcDay(start)) || (end && !utcDay(end)) || (start && end && start > end)) {
    return null;
  }
  return {
    ...(type !== 'ALL' && { type }),
    ...(start && { from: `${start}T00:00:00.000Z` }),
    ...(end && { to: `${end}T23:59:59.999Z` }),
  };
}

interface HistoryPage {
  page: number;
  total: number;
  totalPages: number;
  items: {
    id: string;
    type: MovementType;
    amount: string;
    currency: Currency;
    description: string;
    createdAt: string;
  }[];
}

export const historyQuery: TypedDocumentNode<
  { transactions: HistoryPage },
  { input: HistoryFilters & { accountId: string; page: number; limit: number } }
> = gql`
  query TransactionHistory($input: ListTransactionsInput!) {
    transactions(input: $input) {
      page
      total
      totalPages
      items {
        id
        type
        amount
        currency
        description
        createdAt
      }
    }
  }
`;
