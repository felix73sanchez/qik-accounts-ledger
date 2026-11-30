import { gql, type TypedDocumentNode } from '@apollo/client';
import { CombinedGraphQLErrors } from '@apollo/client/errors';

import type { Currency } from '@/shared/types/currency.js';

export type MovementType = 'CREDIT' | 'DEBIT';

interface MovementDraft {
  accountId: string;
  currency: Currency;
  type: MovementType;
  amount: string;
  description: string;
}

export type MovementAttempt = Readonly<MovementDraft & { idempotencyKey: string }>;

const maxMinorUnits = 9_223_372_036_854_775_807n;

export function minorUnits(value: string): string | null {
  const match = /^(\d{1,17})(?:[.,](\d{1,2}))?$/.exec(value.trim());
  if (!match) return null;

  const [, major = '', fraction = ''] = match;
  const units = BigInt(major) * 100n + BigInt(fraction.padEnd(2, '0'));
  return units > 0n && units <= maxMinorUnits ? units.toString() : null;
}

export function createMovementAttempt(draft: MovementDraft, newKey: () => string): MovementAttempt | null {
  const amount = minorUnits(draft.amount);
  const description = draft.description.trim();
  if (!amount || !description || description.length > 255) return null;

  return Object.freeze({ ...draft, amount, description, idempotencyKey: newKey() });
}

interface MovementData {
  registerTransaction: { id: string; balanceAfter: string };
}

const document: TypedDocumentNode<MovementData, { input: MovementAttempt }> = gql`
  mutation RegisterMovement($input: RegisterTransactionInput!) {
    registerTransaction(input: $input) {
      id
      balanceAfter
    }
  }
`;

export const registerMovement = { mutation: document, fetchPolicy: 'no-cache' } as const;

const definiteRejection: Record<string, string> = {
  INSUFFICIENT_FUNDS: 'Fondos insuficientes.',
  INVALID_TRANSACTION_AMOUNT: 'El importe no es válido.',
  INVALID_ACCOUNT_STATUS: 'Esta cuenta no admite movimientos.',
  ACCOUNT_NOT_FOUND: 'Esta cuenta no está disponible.',
  CURRENCY_MISMATCH: 'La moneda no coincide con la de la cuenta.',
  UNAUTHENTICATED: 'La sesión expiró. Vuelve a iniciar sesión.',
  BAD_USER_INPUT: 'Revisa el importe y la descripción.',
};

export function startingRejection(error: unknown): string | undefined {
  if (!CombinedGraphQLErrors.is(error) || error.errors.length !== 1) return;
  const code = error.errors[0]?.extensions?.code;
  if (typeof code === 'string' && Object.hasOwn(definiteRejection, code)) {
    return definiteRejection[code];
  }
}
