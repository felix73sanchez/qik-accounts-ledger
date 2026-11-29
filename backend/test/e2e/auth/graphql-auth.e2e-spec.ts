import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import { Module, UseGuards, type INestApplication } from '@nestjs/common';
import { ApolloDriver, type ApolloDriverConfig } from '@nestjs/apollo';
import { ConfigModule } from '@nestjs/config';
import { GraphQLModule, Query, Resolver } from '@nestjs/graphql';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import request from 'supertest';

import {
  TOKEN_SERVICE,
  type TokenService,
} from '../../../src/auth/application/ports/token-service.port.js';
import { AuthModule } from '../../../src/auth/auth.module.js';
import { CurrentUser } from '../../../src/auth/presentation/graphql/current-user.decorator.js';
import { GraphqlAuthGuard } from '../../../src/auth/presentation/graphql/graphql-auth.guard.js';
import { USER_REPOSITORY } from '../../../src/users/domain/repositories/user.repository.js';
import { UsersModule } from '../../../src/users/users.module.js';

const jwtSecret = 'a'.repeat(64);

@Resolver()
class TestIdentityResolver {
  @UseGuards(GraphqlAuthGuard)
  @Query(() => String)
  identity(@CurrentUser() user: { userId: string }): string {
    return user.userId;
  }

  @Query(() => String)
  identityWithoutGuard(@CurrentUser() user: { userId: string }): string {
    return user.userId;
  }
}

@Module({
  imports: [AuthModule],
  providers: [TestIdentityResolver],
})
class TestIdentityModule {}

@Module({
  providers: [{ provide: USER_REPOSITORY, useValue: {} }],
  exports: [USER_REPOSITORY],
})
class TestUsersModule {}

describe('Autenticación GraphQL', () => {
  let app: INestApplication;
  let tokens: TokenService;

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          ignoreEnvFile: true,
          ignoreEnvVars: true,
          skipProcessEnv: true,
          load: [
            () => ({ JWT_SECRET: jwtSecret, JWT_EXPIRES_IN_SECONDS: '60' }),
          ],
        }),
        GraphQLModule.forRoot<ApolloDriverConfig>({
          driver: ApolloDriver,
          autoSchemaFile: true,
        }),
        TestIdentityModule,
      ],
    })
      .overrideModule(UsersModule)
      .useModule(TestUsersModule)
      .compile();

    app = module.createNestApplication();
    await app.init();
    tokens = app.get<TokenService>(TOKEN_SERVICE);
  });

  afterAll(async () => {
    await app?.close();
  });

  // GraphQL devuelve errores de ejecución en el cuerpo de una respuesta HTTP 200.
  function identityRequest() {
    return request(app.getHttpServer())
      .post('/graphql')
      .send({ query: '{ identity }' });
  }

  it('entrega al resolver la identidad firmada en el token', async () => {
    const token = await tokens.generateAccessToken('verified-user');
    await identityRequest()
      .set('Authorization', `bearer ${token}`)
      .expect(200)
      .expect({
        data: { identity: 'verified-user' },
      });
  });

  it.each([
    undefined,
    'Basic token',
    'Bearer',
    'Bearer invalid extra',
    'Bearer invalid',
  ])('rechaza credenciales ausentes o inválidas: %s', async (header) => {
    const call = identityRequest();
    if (header) call.set('Authorization', header);
    const { body } = await call.expect(200);
    expect(body).toMatchObject({
      data: null,
      errors: [{ message: 'Credenciales de acceso inválidas' }],
    });
  });

  it.each([
    { expiresIn: -1 },
    { secret: 'b'.repeat(64) },
    { issuer: 'other-issuer' },
    { audience: 'other-audience' },
  ])('rechaza un token que no cumple la configuración JWT', async (options) => {
    const jwt = new JwtService({ secret: jwtSecret });
    const token = await jwt.signAsync(
      { sub: 'verified-user' },
      {
        issuer: 'qik-accounts-ledger',
        audience: 'qik-mobile-client',
        expiresIn: 60,
        ...options,
      },
    );
    const { body } = await identityRequest()
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    expect(body).toMatchObject({
      data: null,
      errors: [{ message: 'Credenciales de acceso inválidas' }],
    });
  });

  it('rechaza el acceso a la identidad si no fue verificada por el guard', async () => {
    const token = await tokens.generateAccessToken('verified-user');
    const { body } = await request(app.getHttpServer())
      .post('/graphql')
      .set('Authorization', `Bearer ${token}`)
      .send({ query: '{ identityWithoutGuard }' })
      .expect(200);
    expect(body).toMatchObject({
      data: null,
      errors: [{ message: 'Credenciales de acceso inválidas' }],
    });
  });
});
