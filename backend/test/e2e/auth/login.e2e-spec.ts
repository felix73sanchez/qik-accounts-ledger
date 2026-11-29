import { afterAll, beforeAll, describe, expect, it, jest } from '@jest/globals';
import { ConfigModule } from '@nestjs/config';
import { Module, ValidationPipe, type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';

import { InvalidCredentialsError } from '../../../src/auth/application/errors/invalid-credentials.error.js';
import { LoginUseCase } from '../../../src/auth/application/use-cases/login.use-case.js';
import { AuthResolver } from '../../../src/auth/presentation/graphql/auth.resolver.js';

import { GraphqlApiModule } from '../../../src/shared/infrastructure/graphql/graphql.module.js';

const execute = jest.fn<LoginUseCase['execute']>();

@Module({
  providers: [AuthResolver, { provide: LoginUseCase, useValue: { execute } }],
})
class LoginTestModule {}

describe('Inicio de sesión GraphQL', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          ignoreEnvFile: true,
          ignoreEnvVars: true,
          skipProcessEnv: true,
          load: [() => ({ NODE_ENV: 'test' })],
        }),
        GraphqlApiModule,
        LoginTestModule,
      ],
    }).compile();

    app = module.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        transform: true,
        whitelist: true,
        forbidNonWhitelisted: true,
      }),
    );
    await app.init();
  });

  afterAll(async () => {
    await app?.close();
  });

  function login(email: string, password: string) {
    return request(app.getHttpServer())
      .post('/graphql')
      .send({
        query:
          'mutation ($input: LoginInput!) { login(input: $input) { accessToken tokenType } }',
        variables: { input: { email, password } },
      });
  }

  it('devuelve el token y el tipo de autenticación', async () => {
    execute.mockResolvedValueOnce({
      accessToken: 'signed-token',
      tokenType: 'Bearer',
    });
    await login('user@example.com', 'password')
      .expect(200)
      .expect({
        data: { login: { accessToken: 'signed-token', tokenType: 'Bearer' } },
      });
    expect(execute).toHaveBeenCalledWith({
      email: 'user@example.com',
      password: 'password',
    });
  });

  it.each([
    ['incorrecto', 'password'],
    ['user@example.com', ''],
  ])(
    'rechaza entradas inválidas antes de autenticar',
    async (email, password) => {
      execute.mockClear();
      const { body } = await login(email, password).expect(200);
      expect(body).toMatchObject({ data: null, errors: [expect.any(Object)] });
      expect(execute).not.toHaveBeenCalled();
    },
  );

  it('rechaza credenciales incorrectas sin revelar el motivo interno', async () => {
    execute.mockRejectedValueOnce(new InvalidCredentialsError());
    const { body } = await login('user@example.com', 'incorrect').expect(200);
    expect(body).toMatchObject({
      data: null,
      errors: [
        {
          message: 'Las credenciales proporcionadas no son válidas',
          extensions: { code: 'UNAUTHENTICATED' },
        },
      ],
    });
  });
  it('no devuelve detalles de una excepción inesperada', async () => {
    execute.mockRejectedValueOnce(new Error('SELECT secret FROM credentials'));
    const { body } = await login('user@example.com', 'password').expect(200);
    expect(body).toMatchObject({
      data: null,
      errors: [
        {
          message: 'Ocurrió un error interno',
          extensions: { code: 'INTERNAL_SERVER_ERROR' },
        },
      ],
    });
    expect(JSON.stringify(body)).not.toMatch(
      /SELECT secret|stacktrace|credentials/,
    );
  });
});
