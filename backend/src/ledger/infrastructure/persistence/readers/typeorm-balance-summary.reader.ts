import { Injectable } from '@nestjs/common';

import { InjectDataSource } from '@nestjs/typeorm';

import { DataSource } from 'typeorm';

import type { BalanceSummaryReader } from '../../../application/ports/balance-summary-reader.port.js';

import type { BalanceSummary } from '../../../application/models/balance-summary.model.js';

import { Money } from '../../../../shared/domain/value-objects/money.js';

import type { Currency } from '../../../../shared/domain/enums/currency.enum.js';

interface BalanceSummaryRow {
  account_id: string;
  currency: Currency;
  balance: string;
  total_credits: string;
  total_debits: string;
}

@Injectable()
export class TypeOrmBalanceSummaryReader
  implements BalanceSummaryReader
{
  constructor(
    @InjectDataSource()
    private readonly dataSource: DataSource,
  ) {}

  async findByAccountId(
    accountId: string,
    userId: string,
  ): Promise<BalanceSummary | null> {
    // Recupera el saldo y las agregaciones en una única consulta.
    const rows = await this.dataSource.query<
      BalanceSummaryRow[]
    >(
      `
        SELECT
          a.id AS account_id,
          a.currency,
          a.balance::text AS balance,

          COALESCE(
            SUM(
              CASE
                WHEN t.type = 'CREDIT'
                THEN t.amount
                ELSE 0
              END
            ),
            0
          )::text AS total_credits,

          COALESCE(
            SUM(
              CASE
                WHEN t.type = 'DEBIT'
                THEN t.amount
                ELSE 0
              END
            ),
            0
          )::text AS total_debits

        FROM accounts a

        LEFT JOIN transactions t
          ON t.account_id = a.id

        WHERE a.id = $1
          AND a.user_id = $2

        GROUP BY
          a.id,
          a.currency,
          a.balance
      `,
      [accountId, userId],
    );

    const row = rows[0];

    if (!row) {
      return null;
    }

    // Convierte los importes sin perder precisión monetaria.
    return {
      accountId: row.account_id,

      balance: Money.fromMinorUnits(
        BigInt(row.balance),
        row.currency,
      ),

      totalCredits: Money.fromMinorUnits(
        BigInt(row.total_credits),
        row.currency,
      ),

      totalDebits: Money.fromMinorUnits(
        BigInt(row.total_debits),
        row.currency,
      ),
    };
  }
}