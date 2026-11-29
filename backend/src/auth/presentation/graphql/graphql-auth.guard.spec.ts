import { describe, expect, it, jest } from '@jest/globals';
import { UnauthorizedException } from '@nestjs/common';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host.js';

import type {
  AuthenticatedUser,
  TokenService,
} from '../../application/ports/token-service.port.js';
import { GraphqlAuthGuard } from './graphql-auth.guard.js';

function setup(authorization?: string) {
  const verifyAccessToken = jest.fn<TokenService['verifyAccessToken']>();
  const tokenService: jest.Mocked<TokenService> = {
    generateAccessToken: jest.fn<TokenService['generateAccessToken']>(),
    verifyAccessToken,
  };
  const graphql: {
    req: { headers: { authorization?: string } };
    currentUser?: AuthenticatedUser;
  } = { req: { headers: { authorization } } };
  const execution = new ExecutionContextHost([
    undefined,
    {},
    graphql,
    undefined,
  ]);
  execution.setType('graphql');
  return {
    execution,
    graphql,
    verifyAccessToken,
    guard: new GraphqlAuthGuard(tokenService),
  };
}

describe('Guard JWT para GraphQL', () => {
  it('asocia exclusivamente la identidad verificada al contexto', async () => {
    const { execution, graphql, verifyAccessToken, guard } =
      setup('bearer signed');
    verifyAccessToken.mockResolvedValue({ userId: 'verified' });
    await expect(guard.canActivate(execution)).resolves.toBe(true);
    expect(verifyAccessToken).toHaveBeenCalledWith('signed');
    expect(graphql.currentUser).toEqual({ userId: 'verified' });
  });

  it.each([undefined, 'Basic signed', 'Bearer', 'Bearer one,two'])(
    'rechaza el encabezado %s sin verificar un token',
    async (header) => {
      const { execution, graphql, verifyAccessToken, guard } = setup(header);
      await expect(guard.canActivate(execution)).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
      expect(verifyAccessToken).not.toHaveBeenCalled();
      expect(graphql.currentUser).toBeUndefined();
    },
  );

  it('no agrega identidad ni divulga el error del verificador si falla', async () => {
    const { execution, graphql, verifyAccessToken, guard } =
      setup('Bearer signed');
    verifyAccessToken.mockRejectedValue(new Error('internal details'));
    await expect(guard.canActivate(execution)).rejects.toThrow(
      'Credenciales de acceso inválidas',
    );
    expect(graphql.currentUser).toBeUndefined();
  });
});
