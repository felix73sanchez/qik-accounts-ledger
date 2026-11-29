import {
  describe,
  it,
  expect,
  beforeEach,
} from '@jest/globals';

import { randomUUID, randomBytes } from 'node:crypto';

import { JwtService } from '@nestjs/jwt';

import { JwtTokenService } from './jwt-token.service.js';

describe('JwtTokenService', () => {
  let jwtService: JwtService;
  let tokenService: JwtTokenService;

  const secret = randomBytes(32).toString('hex');

  beforeEach(() => {
    jwtService = new JwtService({
      secret,

      signOptions: {
        algorithm: 'HS256',
        expiresIn: 900,
        issuer: 'qik-accounts-ledger',
        audience: 'qik-mobile-client',
      },

      verifyOptions: {
        algorithms: ['HS256'],
        issuer: 'qik-accounts-ledger',
        audience: 'qik-mobile-client',
      },
    });

    tokenService = new JwtTokenService(jwtService);
  });

  it('debe generar y verificar un token válido', async () => {
    const userId = randomUUID();

    const token =
      await tokenService.generateAccessToken(userId);

    const result =
      await tokenService.verifyAccessToken(token);

    expect(result).toEqual({ userId });
  });

  it('debe rechazar un token inválido', async () => {
    await expect(
      tokenService.verifyAccessToken('invalid-token'),
    ).rejects.toThrow();
  });

  it('debe rechazar un token firmado con otro secreto', async () => {
    const externalJwtService = new JwtService({
      secret: randomBytes(32).toString('hex'),

      signOptions: {
        algorithm: 'HS256',
        expiresIn: 900,
        issuer: 'qik-accounts-ledger',
        audience: 'qik-mobile-client',
      },
    });

    const token = await externalJwtService.signAsync({
      sub: randomUUID(),
    });

    await expect(
      tokenService.verifyAccessToken(token),
    ).rejects.toThrow();
  });

  it('debe rechazar un token expirado', async () => {
    const token = await jwtService.signAsync(
      {
        sub: randomUUID(),
      },
      {
        expiresIn: -1,
      },
    );

    await expect(
      tokenService.verifyAccessToken(token),
    ).rejects.toThrow();
  });

  it('debe rechazar un token sin identificador de usuario', async () => {
    const token = await jwtService.signAsync({});

    await expect(
      tokenService.verifyAccessToken(token),
    ).rejects.toThrow(
      'El token de acceso no es válido',
    );
  });
});