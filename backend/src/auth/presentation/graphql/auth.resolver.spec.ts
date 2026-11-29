import { describe, expect, it, jest } from '@jest/globals';
import { UnauthorizedException } from '@nestjs/common';
import { Test } from '@nestjs/testing';

import { InvalidCredentialsError } from '../../application/errors/invalid-credentials.error.js';
import { LoginUseCase } from '../../application/use-cases/login.use-case.js';
import { AuthResolver } from './auth.resolver.js';

const input = { email: 'user@example.com', password: 'test-password' };

async function setup() {
  const execute = jest.fn<LoginUseCase['execute']>();
  const module = await Test.createTestingModule({
    providers: [AuthResolver, { provide: LoginUseCase, useValue: { execute } }],
  }).compile();
  return { resolver: module.get(AuthResolver), execute };
}

describe('Resolver de autenticación', () => {
  it('devuelve únicamente los datos de autenticación públicos', async () => {
    const { resolver, execute } = await setup();
    const result = {
      accessToken: 'token',
      tokenType: 'Bearer' as const,
      passwordHash: 'never-expose',
    };
    execute.mockResolvedValue(result);
    await expect(resolver.login(input)).resolves.toEqual({
      accessToken: 'token',
      tokenType: 'Bearer',
    });
    expect(execute).toHaveBeenCalledWith(input);
  });

  it('distingue credenciales incorrectas de un error inesperado', async () => {
    const { resolver, execute } = await setup();
    const unexpected = new Error('unexpected');
    execute
      .mockRejectedValueOnce(new InvalidCredentialsError())
      .mockRejectedValueOnce(unexpected);
    await expect(resolver.login(input)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    await expect(resolver.login(input)).rejects.toBe(unexpected);
  });
});
