import { DEFAULT_LIMIT } from '../../../../shared/application/utils/pagination.js';
import type { PaginatedResult } from '../../../../shared/application/types/paginated-result.type.js';
import { Currency } from '../../../../shared/domain/enums/currency.enum.js';
import { Money } from '../../../../shared/domain/value-objects/money.js';
import type { RedisStringCache } from '../../../../shared/infrastructure/cache/redis-string-cache.js';
import type { TransactionRepository } from '../../../application/repositories/transaction.repository.js';
import { Transaction } from '../../../domain/entities/transaction.entity.js';
import { TransactionType } from '../../../domain/enums/transaction-type.enum.js';
import type { TransactionFilter } from '../../../domain/types/transaction-filter.type.js';
import { TransactionMapper } from '../mappers/transaction.mapper.js';

interface HistoryVersion {
  userId: string;
  total: string;
}

function isTransactionType(value: unknown): value is TransactionType {
  return value === TransactionType.CREDIT || value === TransactionType.DEBIT;
}

function isCurrency(value: unknown): value is Currency {
  return value === Currency.DOP || value === Currency.USD;
}

function restore(value: unknown, accountId: string): Transaction {
  if (typeof value !== 'object' || value === null) {
    throw new Error('El movimiento en caché no es válido');
  }
  const keys = [
    'id',
    'accountId',
    'type',
    'currency',
    'amount',
    'balanceBefore',
    'balanceAfter',
    'description',
    'reference',
    'idempotencyKey',
    'createdAt',
  ] as const;
  const fields: Partial<Record<(typeof keys)[number], unknown>> = value;
  const {
    id,
    type,
    currency,
    amount,
    balanceBefore,
    balanceAfter,
    description,
    reference,
    idempotencyKey,
    createdAt,
  } = fields;
  if (
    fields.accountId !== accountId ||
    typeof id !== 'string' ||
    !isTransactionType(type) ||
    !isCurrency(currency) ||
    typeof amount !== 'string' ||
    typeof balanceBefore !== 'string' ||
    typeof balanceAfter !== 'string' ||
    typeof description !== 'string' ||
    (reference !== null && typeof reference !== 'string') ||
    typeof idempotencyKey !== 'string' ||
    typeof createdAt !== 'string'
  ) {
    throw new Error('El movimiento en caché no es válido');
  }
  const date = new Date(createdAt);
  if (Number.isNaN(date.getTime()))
    throw new Error('La fecha en caché no es válida');
  return Transaction.rehydrate({
    id,
    accountId,
    type,
    createdAt: date,
    description,
    reference: reference ?? undefined,
    idempotencyKey,
    amount: Money.fromMinorUnits(BigInt(amount), currency),
    balanceBefore: Money.fromMinorUnits(BigInt(balanceBefore), currency),
    balanceAfter: Money.fromMinorUnits(BigInt(balanceAfter), currency),
  });
}

export class CachedTransactionRepository implements TransactionRepository {
  constructor(
    private readonly source: TransactionRepository,
    private readonly cache: Pick<
      RedisStringCache,
      'enabled' | 'read' | 'write'
    >,
    private readonly version: (
      accountId: string,
    ) => Promise<HistoryVersion | undefined>,
  ) {}

  findById(id: string): Promise<Transaction | null> {
    return this.source.findById(id);
  }

  findByIdempotencyKey(
    accountId: string,
    key: string,
  ): Promise<Transaction | null> {
    return this.source.findByIdempotencyKey(accountId, key);
  }

  append(transaction: Transaction): Promise<void> {
    return this.source.append(transaction);
  }

  async findByAccountId(
    filter: TransactionFilter,
  ): Promise<PaginatedResult<Transaction>> {
    if (
      !this.cache.enabled ||
      filter.page !== 1 ||
      filter.limit !== DEFAULT_LIMIT ||
      filter.type ||
      filter.from ||
      filter.to
    ) {
      return this.source.findByAccountId(filter);
    }

    const version = await this.version(filter.accountId);
    if (!version || version.total === '0')
      return this.source.findByAccountId(filter);

    // Un append confirmado cambia la versión; un rollback conserva la clave anterior.
    const key = `history:v1:${version.userId}:${filter.accountId}:${version.total}`;
    const total = Number(version.total);
    if (!Number.isSafeInteger(total) || total <= 0)
      return this.source.findByAccountId(filter);

    try {
      const raw = await this.cache.read(key);
      if (raw !== null) {
        const rows: unknown = JSON.parse(raw);
        if (
          Array.isArray(rows) &&
          rows.length === Math.min(total, filter.limit)
        ) {
          const items = rows.map((row: unknown) =>
            restore(row, filter.accountId),
          );
          if (new Set(items.map(({ id }) => id)).size === items.length) {
            return {
              items,
              total,
              page: filter.page,
              limit: filter.limit,
              totalPages: Math.ceil(total / filter.limit),
            };
          }
        }
      }
    } catch {
      // Redis y sus datos derivados no son fuentes de verdad.
    }

    const result = await this.source.findByAccountId(filter);
    if (result.total === total) {
      const latest = await this.version(filter.accountId);
      if (latest?.total === version.total && latest.userId === version.userId) {
        try {
          await this.cache.write(
            key,
            JSON.stringify(
              result.items.map((item) => TransactionMapper.toPersistence(item)),
            ),
          );
        } catch {
          // La disponibilidad de la caché no condiciona la consulta.
        }
      }
    }
    return result;
  }
}
