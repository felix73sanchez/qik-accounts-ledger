import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';

@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],

      useFactory: (configService: ConfigService) => ({
        type: 'postgres',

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

        autoLoadEntities: true,

        synchronize: false,

        logging: false,
      }),
    }),
  ],
})
export class DatabaseModule {}