import { describe, expect, it, jest } from '@jest/globals';
import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import request from 'supertest';

import { LoginUseCase } from '../../../src/auth/application/use-cases/login.use-case.js';
import { AuthResolver } from '../../../src/auth/presentation/graphql/auth.resolver.js';
import { configureApplication } from '../../../src/configure-application.js';
import { GraphqlApiModule } from '../../../src/shared/infrastructure/graphql/graphql.module.js';

const execute = jest.fn<LoginUseCase['execute']>().mockResolvedValue({
  accessToken: 'fixture-token',
  tokenType: 'Bearer',
});

@Module({
  providers: [AuthResolver, { provide: LoginUseCase, useValue: { execute } }],
})
class TestLoginModule {}

async function withApplication(
  run: (server: ReturnType<typeof request>) => Promise<void>,
) {
  const config = {
    NODE_ENV: 'test',
    CORS_ALLOWED_ORIGINS: 'https://mobile.example.com',
  };
  const module = await Test.createTestingModule({
    imports: [
      ConfigModule.forRoot({
        ignoreEnvFile: true,
        ignoreEnvVars: true,
        skipProcessEnv: true,
        load: [() => config],
      }),
      GraphqlApiModule,
      TestLoginModule,
    ],
  }).compile();
  const app = module.createNestApplication<NestExpressApplication>();
  try {
    configureApplication(app, new ConfigService(config));
    await app.init();
    await run(request(app.getHttpServer()));
  } finally {
    await app.close();
  }
}

describe('Límites HTTP y GraphQL', () => {
  it('limita CORS a orígenes permitidos y mantiene clientes sin Origin', async () => {
    await withApplication(async (server) => {
      await server
        .options('/graphql')
        .set('Origin', 'https://mobile.example.com')
        .set('Access-Control-Request-Method', 'POST')
        .expect(204)
        .expect('Access-Control-Allow-Origin', 'https://mobile.example.com');
      const denied = await server
        .options('/graphql')
        .set('Origin', 'https://other.example.com')
        .set('Access-Control-Request-Method', 'POST');
      expect(denied.headers['access-control-allow-origin']).toBeUndefined();
      const native = await server
        .post('/graphql')
        .send({ query: '{ health }' })
        .expect(200);
      expect(native.body).toEqual({ data: { health: 'OK' } });
      expect(native.headers['x-powered-by']).toBeUndefined();
    });
  });

  it('rechaza cuerpos grandes y operaciones costosas antes de resolver', async () => {
    await withApplication(async (server) => {
      await server
        .post('/graphql')
        .send({ query: '{ health }' + ' '.repeat(65_536) })
        .expect(413);
      const aliases = Array.from(
        { length: 11 },
        (_, i) =>
          `a${i}: login(input: {email:"valid@example.com",password:"password"}) { tokenType }`,
      ).join(' ');
      execute.mockClear();
      const response = await server
        .post('/graphql')
        .send({ query: `mutation { ${aliases} }` })
        .expect(400);
      expect(response.body.errors[0].extensions.code).toBe('QUERY_TOO_COMPLEX');
      expect(execute).not.toHaveBeenCalled();
    });
  });

  it('limita intentos por IP real aun si se cambian encabezados reenviados', async () => {
    await withApplication(async (server) => {
      const query =
        'mutation { login(input: {email:"valid@example.com",password:"password"}) { tokenType } }';
      execute.mockClear();
      for (let attempt = 0; attempt < 10; attempt++) {
        await server
          .post('/graphql')
          .send({ query })
          .expect(200)
          .expect({ data: { login: { tokenType: 'Bearer' } } });
      }
      const response = await server
        .post('/graphql')
        .set('X-Forwarded-For', '192.0.2.10')
        .send({ query })
        .expect(429);
      expect(response.body.errors[0].extensions).toEqual({
        code: 'RATE_LIMITED',
      });
      expect(execute).toHaveBeenCalledTimes(10);
    });
  });
});
