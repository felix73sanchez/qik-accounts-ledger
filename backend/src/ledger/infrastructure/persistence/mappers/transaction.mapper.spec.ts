import { randomUUID } from 'node:crypto';

import {
  describe,
  it,
  expect,
  beforeEach,
} from '@jest/globals';

import { Transaction } from '../../../domain/entities/transaction.entity.js';

import { TransactionType } from '../../../domain/enums/transaction-type.enum.js';

import { InconsistentBalanceError } from '../../../domain/errors/inconsistent-balance.error.js';

import { TransactionOrmEntity } from '../entities/transaction.orm-entity.js';

import { TransactionMapper } from './transaction.mapper.js';

import { Money } from '../../../../shared/domain/value-objects/money.js';

import { Currency } from '../../../../shared/domain/enums/currency.enum.js';

describe('TransactionMapper', () => {
  let transaction: Transaction;
  let entity: TransactionOrmEntity;

  beforeEach(() => {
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
  });

  it('debe convertir una transacción de dominio a persistencia', () => {
    expect(entity).toBeInstanceOf(TransactionOrmEntity);

    expect(entity.id).toBe(transaction.id);
    expect(entity.accountId).toBe(transaction.accountId);
    expect(entity.type).toBe(TransactionType.CREDIT);

    expect(entity.amount).toBe('50000');
    expect(entity.balanceBefore).toBe('100000');
    expect(entity.balanceAfter).toBe('150000');

    expect(entity.currency).toBe(Currency.DOP);

    expect(entity.description).toBe(transaction.description);
    expect(entity.reference).toBe(transaction.reference);
    expect(entity.createdAt).toEqual(transaction.createdAt);

    expect(entity.idempotencyKey).toBe(
      transaction.idempotencyKey,
    );
  });

  it('debe reconstruir una transacción desde persistencia', () => {
    const result = TransactionMapper.toDomain(entity);

    expect(result).toBeInstanceOf(Transaction);

    expect(result.id).toBe(transaction.id);
    expect(result.accountId).toBe(transaction.accountId);
    expect(result.type).toBe(transaction.type);

    expect(result.amount.amount).toBe(50000n);
    expect(result.balanceBefore.amount).toBe(100000n);
    expect(result.balanceAfter.amount).toBe(150000n);

    expect(result.amount.currency).toBe(Currency.DOP);

    expect(result.description).toBe(transaction.description);
    expect(result.reference).toBe(transaction.reference);

    expect(result.createdAt).toEqual(transaction.createdAt);
  });

  it('debe conservar los datos durante la conversión de ida y vuelta', () => {
    const restored = TransactionMapper.toDomain(entity);

    const persisted = TransactionMapper.toPersistence(restored);

    expect(persisted).toEqual(entity);
  });

  it('debe rechazar un movimiento con saldo inconsistente', () => {
    entity.balanceAfter = '999999';

    expect(() =>
      TransactionMapper.toDomain(entity),
    ).toThrow(InconsistentBalanceError);
  });

  it('debe conservar una referencia nula', () => {
    entity.reference = null;

    const result = TransactionMapper.toDomain(entity);

    expect(result.reference).toBeNull();
  });

  it('debe conservar la clave de idempotencia durante ambas conversiones', () => {
    const restored = TransactionMapper.toDomain(entity);

    expect(restored.idempotencyKey).toBe(
      transaction.idempotencyKey,
    );

    const persisted = TransactionMapper.toPersistence(restored);

    expect(persisted.idempotencyKey).toBe(
      transaction.idempotencyKey,
    );
  });
});