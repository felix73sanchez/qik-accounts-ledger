import { NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';

import { AppModule } from './app.module.js';
import { configureApplication } from './configure-application.js';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule);
  const config = app.get(ConfigService);
  configureApplication(app, config);
  const port = Number(config.get<string>('PORT') ?? '3000');
  await app.listen(port);
}

bootstrap().catch((error: unknown) => {
  console.error('No fue posible iniciar la aplicación', error);
  process.exitCode = 1;
});
