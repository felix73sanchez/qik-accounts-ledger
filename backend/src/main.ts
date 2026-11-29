import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AppModule } from './app.module.js';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule);

  const configService = app.get(ConfigService);

  // Valida y transforma los datos de entrada de la API.
  app.useGlobalPipes(
    new ValidationPipe({

      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: {
        enableImplicitConversion: false,
      },
    }),
  );

  const port = Number(
    configService.get<string>('PORT') ?? '3000',
  );

  await app.listen(port);
}

bootstrap().catch((error: unknown) => {
  console.error(
    'No fue posible iniciar la aplicación',
    error,
  );

  process.exitCode = 1;
});