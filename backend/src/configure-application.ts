import { ValidationPipe, type INestApplication } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

export function configureApplication(
  app: INestApplication,
  config: ConfigService,
): void {
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: { enableImplicitConversion: false },
      validationError: { target: false, value: false },
    }),
  );

  if (config.get<string>('NODE_ENV') === 'development') {
    const options = new DocumentBuilder()
      .setTitle('Qik Accounts & Ledger — HTTP')
      .setDescription(
        'REST endpoints only. The financial API is available at POST /graphql.',
      )
      .setVersion('1.0')
      .build();
    SwaggerModule.setup('docs', app, () =>
      SwaggerModule.createDocument(app, options),
    );
  }
}
