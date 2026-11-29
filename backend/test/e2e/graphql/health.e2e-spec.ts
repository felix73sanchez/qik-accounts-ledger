import { describe, it, expect, beforeAll, afterAll } from '@jest/globals';

import { Test } from '@nestjs/testing';

import { ConfigModule } from '@nestjs/config';

import type { INestApplication } from '@nestjs/common';

import request from 'supertest';

import type { Server } from 'node:http';
import { stat } from 'node:fs/promises';

import { GraphqlApiModule } from '../../../src/shared/infrastructure/graphql/graphql.module.js';

describe('GraphQL Health - E2E', () => {
  let app: INestApplication;

  let server: Server;
  let schemaModifiedAt: bigint;

  beforeAll(async () => {
    schemaModifiedAt = (await stat('schema.gql', { bigint: true })).mtimeNs;
    const moduleRef = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          ignoreEnvFile: true,
          ignoreEnvVars: true,
          skipProcessEnv: true,
          load: [() => ({ NODE_ENV: 'test' })],
        }),

        GraphqlApiModule,
      ],
    }).compile();

    app = moduleRef.createNestApplication();

    await app.init();

    server = app.getHttpServer() as Server;
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }
  });

  it('no sobrescribe el esquema versionado al inicializar GraphQL', async () => {
    expect((await stat('schema.gql', { bigint: true })).mtimeNs).toBe(
      schemaModifiedAt,
    );
  });

  it('debe ejecutar correctamente una consulta GraphQL', async () => {
    await request(server)
      .post('/graphql')
      .send({
        query: 'query { health }',
      })
      .expect(200)
      .expect({
        data: {
          health: 'OK',
        },
      });
  });

  it('debe ejecutar una operación GraphQL nombrada', async () => {
    await request(server)
      .post('/graphql')
      .send({
        operationName: 'HealthCheck',
        query: 'query HealthCheck { health }',
      })
      .expect(200)
      .expect({
        data: {
          health: 'OK',
        },
      });
  });

  it('debe rechazar una consulta con campos inexistentes', async () => {
    const response = await request(server)
      .post('/graphql')
      .send({
        query: 'query { unknownField }',
      })
      .expect(400);

    const body: {
      errors?: Array<{
        message: string;
      }>;
    } = JSON.parse(response.text);

    expect(body.errors).toHaveLength(1);

    expect(body.errors?.[0]?.message).toContain('unknownField');
  });
});
