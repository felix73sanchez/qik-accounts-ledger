import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { DatabaseModule } from './shared/infrastructure/database/database.module.js';
import { GraphqlApiModule } from './shared/infrastructure/graphql/graphql.module.js';
import { UsersModule } from './users/users.module.js';
import { AuthModule } from './auth/auth.module.js';
import { AccountsModule } from './accounts/accounts.module.js';
import { LedgerModule } from './ledger/ledger.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '../.env',
    }),

    DatabaseModule,
    GraphqlApiModule,
    UsersModule,
    AuthModule,
    AccountsModule,
    LedgerModule,
  ],

  controllers: [AppController],

  providers: [AppService],
})
export class AppModule {}