import { randomUUID } from 'node:crypto';

import {
  describe,
  it,
  expect,
  beforeEach,
  jest,
} from '@jest/globals';

import {
  Between,
  MoreThanOrEqual,
  LessThanOrEqual,
  type Repository,
  type InsertResult,
} from 'typeorm';

import { Transaction } from '../../../domain/entities/transaction.entity.js';

import { TransactionType } from '../../../domain/enums/transaction-type.enum.js';

import type { TransactionFilter } from '../../../domain/types/transaction-filter.type.js';

import { TransactionOrmEntity } from '../entities/transaction.orm-entity.js';

import { TransactionMapper } from '../mappers/transaction.mapper.js';

import { TypeOrmTransactionRepository } from './typeorm-transaction.repository.js';

import { Money } from '../../../../shared/domain/value-objects/money.js';

import { Currency } from '../../../../shared/domain/enums/currency.enum.js';

describe('TypeOrmTransactionRepository', () => {
  let repository: TypeOrmTransactionRepository;
  let transaction: Transaction;
  let entity: TransactionOrmEntity;
  let filter: TransactionFilter;

  const ormRepository = {
    findOneBy: jest.fn<
      Repository<TransactionOrmEntity>['findOneBy']
    >(),

    findAndCount: jest.fn<
      Repository<TransactionOrmEntity>['findAndCount']
    >(),

    insert: jest.fn<
      (entity: TransactionOrmEntity) => Promise<InsertResult>
    >(),
  };

  beforeEach(() => {
    jest.resetAllMocks();

    transaction = Transaction.create({
      accountId: randomUUID(),
      type: TransactionType.CREDIT,
      amount: Money.fromMinorUnits(50000n, Currency.DOP),
      balanceBefore: Money.fromMinorUnits(100000n, Currency.DOP),
      balanceAfter: Money.fromMinorUnits(150000n, Currency.DOP),
      description: 'Depósito bancario',
      reference: 'REF-001',
      idempotencyKey: randomUUID(),
    });

    entity = TransactionMapper.toPersistence(transaction);

    filter = {
      accountId: transaction.accountId,
      page: 1,
      limit: 20,
    };

    repository = new TypeOrmTransactionRepository(
      ormRepository as unknown as Repository<TransactionOrmEntity>,
    );

    ormRepository.findAndCount.mockResolvedValue([
      [entity],
      1,
    ]);

    ormRepository.insert.mockResolvedValue({
      identifiers: [{ id: transaction.id }],
      generatedMaps: [],
      raw: [],
    });
  });

  describe('Búsqueda por identificador', () => {
    it('debe recuperar una transacción existente', async () => {
      ormRepository.findOneBy.mockResolvedValue(entity);

      const result = await repository.findById(transaction.id);

      expect(result).toBeInstanceOf(Transaction);
      expect(result?.id).toBe(transaction.id);

      expect(ormRepository.findOneBy).toHaveBeenCalledWith({
        id: transaction.id,
      });
    });

    it('debe retornar null cuando la transacción no existe', async () => {
      ormRepository.findOneBy.mockResolvedValue(null);

      const result = await repository.findById(randomUUID());

      expect(result).toBeNull();
    });
  });

  describe('Búsqueda por clave de idempotencia', () => {
    it('debe recuperar una transacción por cuenta y clave de idempotencia', async () => {
      ormRepository.findOneBy.mockResolvedValue(entity);

      const result = await repository.findByIdempotencyKey(
        transaction.accountId,
        transaction.idempotencyKey,
      );

      expect(result).toBeInstanceOf(Transaction);

      expect(result?.id).toBe(transaction.id);

      expect(result?.idempotencyKey).toBe(
        transaction.idempotencyKey,
      );

      expect(ormRepository.findOneBy).toHaveBeenCalledWith({
        accountId: transaction.accountId,
        idempotencyKey: transaction.idempotencyKey,
      });
    });

    it('debe retornar null cuando la clave de idempotencia no existe', async () => {
      ormRepository.findOneBy.mockResolvedValue(null);

      const idempotencyKey = randomUUID();

      const result = await repository.findByIdempotencyKey(
        transaction.accountId,
        idempotencyKey,
      );

      expect(result).toBeNull();

      expect(ormRepository.findOneBy).toHaveBeenCalledWith({
        accountId: transaction.accountId,
        idempotencyKey,
      });
    });
  });

  describe('Consulta de movimientos', () => {
    it('debe recuperar los movimientos de una cuenta', async () => {
      const result = await repository.findByAccountId(filter);

      expect(result.items).toHaveLength(1);
      expect(result.items[0]).toBeInstanceOf(Transaction);
      expect(result.items[0]?.id).toBe(transaction.id);

      expect(result.total).toBe(1);
      expect(result.page).toBe(1);
      expect(result.limit).toBe(20);
      expect(result.totalPages).toBe(1);

      expect(ormRepository.findAndCount).toHaveBeenCalledWith({
        where: {
          accountId: filter.accountId,
        },
        order: {
          createdAt: 'DESC',
          id: 'DESC',
        },
        skip: 0,
        take: 20,
      });
    });

    it('debe retornar una lista vacía cuando no existen movimientos', async () => {
      ormRepository.findAndCount.mockResolvedValue([[], 0]);

      const result = await repository.findByAccountId(filter);

      expect(result).toEqual({
        items: [],
        total: 0,
        page: 1,
        limit: 20,
        totalPages: 0,
      });
    });

    it('debe filtrar los movimientos por tipo', async () => {
      await repository.findByAccountId({
        ...filter,
        type: TransactionType.CREDIT,
      });

      expect(ormRepository.findAndCount).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            accountId: filter.accountId,
            type: TransactionType.CREDIT,
          },
        }),
      );
    });

    it('debe filtrar los movimientos desde una fecha', async () => {
      const from = new Date('2026-01-01T00:00:00Z');

      await repository.findByAccountId({
        ...filter,
        from,
      });

      expect(ormRepository.findAndCount).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            accountId: filter.accountId,
            createdAt: MoreThanOrEqual(from),
          },
        }),
      );
    });

    it('debe filtrar los movimientos hasta una fecha', async () => {
      const to = new Date('2026-01-31T23:59:59Z');

      await repository.findByAccountId({
        ...filter,
        to,
      });

      expect(ormRepository.findAndCount).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            accountId: filter.accountId,
            createdAt: LessThanOrEqual(to),
          },
        }),
      );
    });

    it('debe filtrar los movimientos por un rango de fechas', async () => {
      const from = new Date('2026-01-01T00:00:00Z');
      const to = new Date('2026-01-31T23:59:59Z');

      await repository.findByAccountId({
        ...filter,
        from,
        to,
      });

      expect(ormRepository.findAndCount).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            accountId: filter.accountId,
            createdAt: Between(from, to),
          },
        }),
      );
    });

    it('debe aplicar correctamente la paginación', async () => {
      ormRepository.findAndCount.mockResolvedValue([
        [entity],
        41,
      ]);

      const result = await repository.findByAccountId({
        ...filter,
        page: 3,
        limit: 20,
      });

      expect(result.total).toBe(41);
      expect(result.page).toBe(3);
      expect(result.limit).toBe(20);
      expect(result.totalPages).toBe(3);

      expect(ormRepository.findAndCount).toHaveBeenCalledWith(
        expect.objectContaining({
          skip: 40,
          take: 20,
        }),
      );
    });
  });

  describe('Persistencia de movimientos', () => {
    it('debe insertar una transacción utilizando su clave de idempotencia', async () => {
      await repository.append(transaction);

      expect(ormRepository.insert).toHaveBeenCalledTimes(1);

      expect(ormRepository.insert).toHaveBeenCalledWith(
        expect.objectContaining({
          id: transaction.id,
          accountId: transaction.accountId,
          amount: '50000',
          idempotencyKey: transaction.idempotencyKey,
        }),
      );
    });

    it('debe propagar los errores de persistencia', async () => {
      ormRepository.insert.mockRejectedValue(
        new Error('Error de persistencia'),
      );

      await expect(
        repository.append(transaction),
      ).rejects.toThrow('Error de persistencia');
    });
  });
});