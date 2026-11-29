import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';

import { createDatabaseOptions } from './database.config.js';

@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],

      useFactory: (configService: ConfigService) => ({
        ...createDatabaseOptions({
          host: configService.getOrThrow<string>('DB_HOST'),

          port: Number(
            configService.getOrThrow<string>('DB_PORT'),
          ),

          database:
            configService.getOrThrow<string>('DB_NAME'),

          username:
            configService.getOrThrow<string>('DB_USER'),

          password:
            configService.getOrThrow<string>('DB_PASSWORD'),
        }),

        autoLoadEntities: true,
      }),
    }),
  ],
})
export class DatabaseModule {}