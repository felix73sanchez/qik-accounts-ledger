import { unwrapResolverError } from '@apollo/server/errors';
import {
  BadRequestException,
  ForbiddenException,
  UnauthorizedException,
} from '@nestjs/common';
import type { GraphQLFormattedError } from 'graphql';

import { AccountNotFoundError } from '../../../accounts/application/errors/account-not-found.error.js';
import { AccountNotEmptyError } from '../../../accounts/domain/errors/account-not-empty.error.js';
import { InsufficientFundsError } from '../../../accounts/domain/errors/insufficient-funds.error.js';
import { InvalidAccountStatusError } from '../../../accounts/domain/errors/invalid-account-status.error.js';
import { InvalidTransactionAmountError } from '../../../accounts/domain/errors/invalid-transaction-amount.error.js';
import { IdempotencyConflictError } from '../../../ledger/application/errors/idempotency-conflict.error.js';
import { InvalidTransactionFilterError } from '../../../ledger/application/errors/invalid-transaction-filter.error.js';
import { InvalidIdempotencyKeyError } from '../../../ledger/domain/errors/invalid-idempotency-key.error.js';
import { InvalidTransactionError } from '../../../ledger/domain/errors/invalid-transaction.error.js';
import { InvalidPaginationError } from '../../application/errors/invalid-pagination.error.js';
import { CurrencyMismatchError } from '../../domain/errors/currency-mismatch.error.js';

const knownErrors = [
  [UnauthorizedException, 'UNAUTHENTICATED'],
  [ForbiddenException, 'FORBIDDEN'],
  [AccountNotFoundError, 'ACCOUNT_NOT_FOUND'],
  [InsufficientFundsError, 'INSUFFICIENT_FUNDS'],
  [InvalidTransactionAmountError, 'INVALID_TRANSACTION_AMOUNT'],
  [CurrencyMismatchError, 'CURRENCY_MISMATCH'],
  [InvalidAccountStatusError, 'INVALID_ACCOUNT_STATUS'],
  [AccountNotEmptyError, 'INVALID_ACCOUNT_STATUS'],
  [IdempotencyConflictError, 'IDEMPOTENCY_CONFLICT'],
  [InvalidPaginationError, 'INVALID_PAGINATION'],
  [InvalidTransactionFilterError, 'INVALID_TRANSACTION_FILTER'],
  [InvalidIdempotencyKeyError, 'BAD_USER_INPUT'],
  [InvalidTransactionError, 'BAD_USER_INPUT'],
] as const;

export function formatGraphqlError(
  formattedError: GraphQLFormattedError,
  error: unknown,
): GraphQLFormattedError {
  const cause = unwrapResolverError(error);
  const { path, locations } = formattedError;
  const result = (message: string, code: string): GraphQLFormattedError => ({
    message,
    ...(path && { path }),
    ...(locations && { locations }),
    extensions: { code },
  });

  if (cause instanceof BadRequestException) {
    const response = cause.getResponse();
    const message =
      typeof response === 'string'
        ? response
        : 'message' in response && typeof response.message === 'string'
          ? response.message
          : 'La entrada no es válida';
    return result(message, 'BAD_USER_INPUT');
  }

  if (cause instanceof Error) {
    for (const [type, code] of knownErrors) {
      if (cause instanceof type) return result(cause.message, code);
    }
  }

  // Conserva errores del protocolo, sin reproducir valores de variables sensibles.
  if (!path) {
    switch (formattedError.extensions?.code) {
      case 'GRAPHQL_VALIDATION_FAILED': {
        const field =
          /^Cannot query field "([_A-Za-z][_0-9A-Za-z]{0,63})"/.exec(
            formattedError.message,
          )?.[1];
        return result(
          field
            ? `El campo ${field} no existe en el esquema`
            : 'La consulta GraphQL no es válida',
          'GRAPHQL_VALIDATION_FAILED',
        );
      }
      case 'QUERY_TOO_COMPLEX':
        return result(
          'La consulta GraphQL excede el límite permitido',
          'QUERY_TOO_COMPLEX',
        );
      case 'RATE_LIMITED':
        return result(
          'Demasiados intentos de inicio de sesión',
          'RATE_LIMITED',
        );
      case 'GRAPHQL_PARSE_FAILED':
        return result(
          'La consulta GraphQL no tiene una sintaxis válida',
          'GRAPHQL_PARSE_FAILED',
        );
      case 'OPERATION_RESOLUTION_FAILURE':
      case 'BAD_REQUEST':
      case 'BAD_USER_INPUT':
        return result('La entrada no es válida', 'BAD_USER_INPUT');
    }
  }

  return result('Ocurrió un error interno', 'INTERNAL_SERVER_ERROR');
}
