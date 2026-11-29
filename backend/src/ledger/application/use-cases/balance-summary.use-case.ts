import { Inject, Injectable } from '@nestjs/common';

import {
  BALANCE_SUMMARY_READER,
  type BalanceSummaryReader,
} from '../ports/balance-summary-reader.port.js';

import type { BalanceSummary } from '../models/balance-summary.model.js';

import { AccountNotFoundError } from '../../../accounts/application/errors/account-not-found.error.js';

export interface BalanceSummaryInput {
  userId: string;
  accountId: string;
}

@Injectable()
export class BalanceSummaryUseCase {
  constructor(
    @Inject(BALANCE_SUMMARY_READER)
    private readonly balanceSummaryReader: BalanceSummaryReader,
  ) {}

  async execute(
    input: BalanceSummaryInput,
  ): Promise<BalanceSummary> {
    const summary =
      await this.balanceSummaryReader.findByAccountId(
        input.accountId,
        input.userId,
      );

    // Evita revelar la existencia de cuentas ajenas.
    if (!summary) {
      throw new AccountNotFoundError();
    }

    return summary;
  }
}