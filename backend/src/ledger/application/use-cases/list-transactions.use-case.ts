import { Inject, Injectable } from '@nestjs/common';
import {
  ACCOUNT_REPOSITORY,
  type AccountRepository,
} from '../../../accounts/domain/repositories/account.repository.js';
import {
  TRANSACTION_REPOSITORY,
  type TransactionRepository,
} from '../repositories/transaction.repository.js';
import { AccountNotFoundError } from '../../../accounts/application/errors/account-not-found.error.js';
import type { Transaction } from '../../domain/entities/transaction.entity.js';
import { TransactionType } from '../../domain/enums/transaction-type.enum.js';
import type { TransactionFilter } from '../../domain/types/transaction-filter.type.js';
import type { PaginatedResult } from '../../../shared/application/types/paginated-result.type.js';
import { normalizePagination } from '../../../shared/application/utils/pagination.js';
import { InvalidTransactionFilterError } from '../errors/invalid-transaction-filter.error.js';

export interface ListTransactionsInput {
  userId: string;
  accountId: string;
  type?: TransactionType;
  from?: Date;
  to?: Date;
  page?: number;
  limit?: number;
}


@Injectable()
export class ListTransactionsUseCase {
  constructor(
    @Inject(ACCOUNT_REPOSITORY)
    private readonly accountRepository: AccountRepository,

    @Inject(TRANSACTION_REPOSITORY)
    private readonly transactionRepository: TransactionRepository,
  ) {}

  async execute(
    input: ListTransactionsInput,
  ): Promise<PaginatedResult<Transaction>> {
    // Valida y normaliza los parámetros de paginación.
    const { page, limit } = normalizePagination(input);

    // Valida los filtros proporcionados.
    this.validateFilters(input);

    // Recupera la cuenta bancaria.
    const account =
      await this.accountRepository.findById(
        input.accountId,
      );

    // Comprueba la existencia y propiedad de la cuenta.
    if (!account || account.userId !== input.userId) {
      throw new AccountNotFoundError();
    }

    // Construye los filtros de consulta.
    const filter: TransactionFilter = {
      accountId: account.id,
      page,
      limit,
    };

    if (input.type !== undefined) {
      filter.type = input.type;
    }

    if (input.from !== undefined) {
      filter.from = input.from;
    }

    if (input.to !== undefined) {
      filter.to = input.to;
    }

    return this.transactionRepository.findByAccountId(
      filter,
    );
  }

  // Valida el tipo de movimiento y el rango de fechas.
  private validateFilters(
    input: ListTransactionsInput,
  ): void {
    if (
      input.type !== undefined &&
      !Object.values(TransactionType).includes(input.type)
    ) {
      throw new InvalidTransactionFilterError(
        'El tipo de transacción no es válido',
      );
    }

    if (
      input.from !== undefined &&
      (
        !(input.from instanceof Date) ||
        Number.isNaN(input.from.getTime())
      )
    ) {
      throw new InvalidTransactionFilterError(
        'La fecha inicial no es válida',
      );
    }

    if (
      input.to !== undefined &&
      (
        !(input.to instanceof Date) ||
        Number.isNaN(input.to.getTime())
      )
    ) {
      throw new InvalidTransactionFilterError(
        'La fecha final no es válida',
      );
    }

    if (
      input.from !== undefined &&
      input.to !== undefined &&
      input.from.getTime() > input.to.getTime()
    ) {
      throw new InvalidTransactionFilterError(
        'La fecha inicial no puede ser posterior a la fecha final',
      );
    }
  }
}