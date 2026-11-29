import { Module } from '@nestjs/common';

import {
  ConfigModule,
  ConfigService,
} from '@nestjs/config';

import { JwtModule } from '@nestjs/jwt';
import { UsersModule } from '../users/users.module.js';
import { PASSWORD_HASHER } from './application/ports/password-hasher.port.js';
import { TOKEN_SERVICE } from './application/ports/token-service.port.js';
import { LoginUseCase } from './application/use-cases/login.use-case.js';
import { Argon2PasswordHasher } from './infrastructure/security/argon2-password-hasher.js';
import { JwtTokenService } from './infrastructure/security/jwt-token.service.js';
import { GraphqlAuthGuard } from './presentation/graphql/graphql-auth.guard.js';
import { AuthResolver } from './presentation/graphql/auth.resolver.js';

@Module({
  imports: [
    UsersModule,

    JwtModule.registerAsync({
      imports: [ConfigModule],

      inject: [ConfigService],

      useFactory: (configService: ConfigService) => {
        const secret =
          configService.getOrThrow<string>('JWT_SECRET');

        const expiresIn = Number(
          configService.getOrThrow<string>(
            'JWT_EXPIRES_IN_SECONDS',
          ),
        );

        if (
          !/^[a-f0-9]{64}$/i.test(secret)
        ) {
          throw new Error(
            'El secreto JWT debe contener 64 caracteres hexadecimales',
          );
        }

        if (
          !Number.isSafeInteger(expiresIn) ||
          expiresIn <= 0
        ) {
          throw new Error(
            'La duración del token JWT no es válida',
          );
        }

        return {
          secret,

          signOptions: {
            algorithm: 'HS256',
            expiresIn,
            issuer: 'qik-accounts-ledger',
            audience: 'qik-mobile-client',
          },

          verifyOptions: {
            algorithms: ['HS256'],
            issuer: 'qik-accounts-ledger',
            audience: 'qik-mobile-client',
          },
        };
      },
    }),
  ],

  providers: [
    {
      provide: PASSWORD_HASHER,
      useClass: Argon2PasswordHasher,
    },
    {
      provide: TOKEN_SERVICE,
      useClass: JwtTokenService,
    },

    LoginUseCase,
    GraphqlAuthGuard,
    AuthResolver,
  ],

  exports: [
    TOKEN_SERVICE,
    LoginUseCase,
    GraphqlAuthGuard,
  ],
})
export class AuthModule {}