import type { NestExpressApplication } from '@nestjs/platform-express';
import { describe, expect, it } from '@jest/globals';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import request from 'supertest';

import { AppController } from '../../../src/app.controller.js';
import { AppService } from '../../../src/app.service.js';
import { configureApplication } from '../../../src/configure-application.js';

describe('Documentación HTTP', () => {
  it.each(['development', 'production'])(
    'expone Swagger solo en desarrollo y conserva el health REST en %s',
    async (environment) => {
      const module = await Test.createTestingModule({
        controllers: [AppController],
        providers: [AppService],
      }).compile();
      const app = module.createNestApplication<NestExpressApplication>();
      try {
        configureApplication(app, new ConfigService({ NODE_ENV: environment }));
        await app.init();
        const server = request(app.getHttpServer());
        await server.get('/health').expect(200).expect({ status: 'ok' });
        if (environment === 'development') {
          const response = await server.get('/docs-json').expect(200);
          expect(Object.keys(response.body.paths).sort()).toEqual([
            '/',
            '/health',
          ]);
          await server.get('/docs').expect(200);
        } else {
          await server.get('/docs').expect(404);
          await server.get('/docs-json').expect(404);
          await server.get('/docs-yaml').expect(404);
        }
      } finally {
        await app.close();
      }
    },
  );
});
