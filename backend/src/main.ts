import { ConsoleLogger } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';

import { AppModule } from './app.module.js';
import { configureApplication } from './configure-application.js';

class ProductionLogger extends ConsoleLogger {
  override error(): void {
    super.error('Error interno de la aplicación');
  }
}

async function bootstrap(): Promise<void> {
  const production = process.env.NODE_ENV === 'production';
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    logger: production ? new ProductionLogger() : undefined,
  });
  const config = app.get(ConfigService);
  configureApplication(app, config);
  app.enableShutdownHooks();
  const port = Number(config.get<string>('PORT') ?? '3000');
  await app.listen(port);
}

bootstrap().catch((error: unknown) => {
  if (process.env.NODE_ENV === 'production') {
    console.error('No fue posible iniciar la aplicación');
  } else {
    console.error('No fue posible iniciar la aplicación', error);
  }
  process.exitCode = 1;
});
