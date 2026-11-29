import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';

import type {
  TokenService,
  AuthenticatedUser,
} from '../../application/ports/token-service.port.js';

interface AccessTokenPayload {
  sub: string;
  iat: number;
  exp: number;
}

@Injectable()
export class JwtTokenService implements TokenService {
  constructor(
    private readonly jwtService: JwtService,
  ) {}

  // Genera un token de acceso asociado al usuario.
  async generateAccessToken(
    userId: string,
  ): Promise<string> {
    return this.jwtService.signAsync({
      sub: userId,
    });
  }

  // Verifica la autenticidad y expiración del token.
  async verifyAccessToken(
    token: string,
  ): Promise<AuthenticatedUser> {
    const payload =
      await this.jwtService.verifyAsync<AccessTokenPayload>(
        token,
      );

    if (
      typeof payload.sub !== 'string' ||
      !payload.sub ||
      !Number.isSafeInteger(payload.exp)
    ) {
      throw new Error('El token de acceso no es válido');
    }

    return {
      userId: payload.sub,
    };
  }
}