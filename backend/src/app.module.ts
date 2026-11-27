import { Module } from '@nestjs/common';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { AccountsModule } from './accounts/accounts.module.js';
import { LedgerModule } from './ledger/ledger.module.js';

@Module({
  imports: [AccountsModule, LedgerModule],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
