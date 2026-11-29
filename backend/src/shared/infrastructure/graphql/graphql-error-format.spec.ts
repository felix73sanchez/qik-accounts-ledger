import { describe, expect, it } from '@jest/globals';
import {
  BadRequestException,
  ForbiddenException,
  UnauthorizedException,
} from '@nestjs/common';
import { GraphQLError } from 'graphql';

import { AccountNotFoundError } from '../../../accounts/application/errors/account-not-found.error.js';
import { InsufficientFundsError } from '../../../accounts/domain/errors/insufficient-funds.error.js';
import { IdempotencyConflictError } from '../../../ledger/application/errors/idempotency-conflict.error.js';
import { formatGraphqlError } from './graphql-error-format.js';

describe('Formato de errores GraphQL', () => {
  it.each([
    [new UnauthorizedException('No autorizado'), 'UNAUTHENTICATED'],
    [new ForbiddenException('Prohibido'), 'FORBIDDEN'],
    [new BadRequestException('Entrada inválida'), 'BAD_USER_INPUT'],
    [new AccountNotFoundError(), 'ACCOUNT_NOT_FOUND'],
    [new InsufficientFundsError(), 'INSUFFICIENT_FUNDS'],
    [new IdempotencyConflictError(), 'IDEMPOTENCY_CONFLICT'],
  ])('clasifica el error esperado sin extensiones internas', (cause, code) => {
    const error = new GraphQLError(cause.message, {
      originalError: cause,
      path: ['operation'],
    });
    expect(formatGraphqlError(error.toJSON(), error)).toEqual({
      message: cause.message,
      path: ['operation'],
      extensions: { code },
    });
  });

  it('oculta errores inesperados incluso cuando incluyen información sensible', () => {
    const cause = new Error(
      'SELECT private_token FROM users WHERE credential=secret',
    );
    const error = new GraphQLError(cause.message, {
      originalError: cause,
      path: ['operation'],
      extensions: { stacktrace: ['sensitive'] },
    });
    expect(formatGraphqlError(error.toJSON(), error)).toEqual({
      message: 'Ocurrió un error interno',
      path: ['operation'],
      extensions: { code: 'INTERNAL_SERVER_ERROR' },
    });
  });

  it('no refleja valores de variables fallidas al usuario', () => {
    const error = new GraphQLError('La variable contiene credential=secret', {
      extensions: { code: 'BAD_USER_INPUT' },
    });
    expect(formatGraphqlError(error.toJSON(), error)).toEqual({
      message: 'La entrada no es válida',
      extensions: { code: 'BAD_USER_INPUT' },
    });
  });
  it('no refleja valores literales sensibles en errores de validación', () => {
    const error = new GraphQLError(
      'String cannot represent a non string value: {token: "credential-secret"}',
      {
        extensions: { code: 'GRAPHQL_VALIDATION_FAILED' },
      },
    );
    const result = formatGraphqlError(error.toJSON(), error);
    expect(result.extensions?.code).toBe('GRAPHQL_VALIDATION_FAILED');
    expect(JSON.stringify(result)).not.toContain('credential-secret');
  });
});
