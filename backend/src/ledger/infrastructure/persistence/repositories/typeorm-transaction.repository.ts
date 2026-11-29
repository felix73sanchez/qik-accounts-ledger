import {
  Between,
  MoreThanOrEqual,
  LessThanOrEqual,
  type Repository,
  type FindOptionsWhere,
} from 'typeorm';

import type { Transaction } from '../../../domain/entities/transaction.entity.js';

import type { TransactionRepository } from '../../../application/repositories/transaction.repository.js';

import type { TransactionFilter } from '../../../domain/types/transaction-filter.type.js';

import type { PaginatedResult } from '../../../../shared/application/types/paginated-result.type.js';

import { TransactionOrmEntity } from '../entities/transaction.orm-entity.js';
import { TransactionMapper } from '../mappers/transaction.mapper.js';

export class TypeOrmTransactionRepository
  implements TransactionRepository
{
  constructor(
    private readonly repository: Repository<TransactionOrmEntity>,
  ) {}

  // Recupera un movimiento por su identificador.
  async findById(id: string): Promise<Transaction | null> {
    const entity = await this.repository.findOneBy({ id });

    return entity
      ? TransactionMapper.toDomain(entity)
      : null;
  }

  // Recupera los movimientos de una cuenta aplicando filtros.
  async findByAccountId(
    filter: TransactionFilter,
  ): Promise<PaginatedResult<Transaction>> {
    const where = this.buildWhere(filter);

    const { page, limit } = filter;

    const [entities, total] =
      await this.repository.findAndCount({
        where,
        order: {
          createdAt: 'DESC',
          id: 'DESC',
        },
        skip: (page - 1) * limit,
        take: limit,
      });

    return {
      items: entities.map((entity) =>
        TransactionMapper.toDomain(entity),
      ),
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  // Recupera un movimiento previamente registrado con la misma clave.
async findByIdempotencyKey(
  accountId: string,
  idempotencyKey: string,
): Promise<Transaction | null> {
  const entity = await this.repository.findOneBy({
    accountId,
    idempotencyKey,
  });

  return entity
    ? TransactionMapper.toDomain(entity)
    : null;
}

  // Registra un nuevo movimiento sin modificar los existentes.
  async append(transaction: Transaction): Promise<void> {
    const entity = TransactionMapper.toPersistence(transaction);

    await this.repository.insert(entity);
  }

  // Construye las condiciones de búsqueda dinámicamente.
  private buildWhere(
    filter: TransactionFilter,
  ): FindOptionsWhere<TransactionOrmEntity> {
    const where: FindOptionsWhere<TransactionOrmEntity> = {
      accountId: filter.accountId,
    };

    if (filter.type) {
      where.type = filter.type;
    }

    if (filter.from && filter.to) {
      where.createdAt = Between(filter.from, filter.to);
    } else if (filter.from) {
      where.createdAt = MoreThanOrEqual(filter.from);
    } else if (filter.to) {
      where.createdAt = LessThanOrEqual(filter.to);
    }

    return where;
  }
}