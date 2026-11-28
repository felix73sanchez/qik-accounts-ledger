import { randomUUID } from 'node:crypto';

import { TransactionMapper } from './transaction.mapper.js';
import { TransactionOrmEntity } from '../entities/transaction.orm-entity.js';
import { Transaction } from '../../../domain/entities/transaction.entity.js';
import { TransactionType } from '../../../domain/enums/transaction-type.enum.js';
import { Money } from '../../../../shared/domain/value-objects/money.js';
import { Currency } from '../../../../shared/domain/enums/currency.enum.js';
import { InconsistentBalanceError } from '../../../domain/errors/inconsistent-balance.error.js';

describe('TransactionMapper', () => {
  let transaction: Transaction;

  beforeEach(() => {
    transaction = Transaction.create({
      accountId: randomUUID(),
      type: TransactionType.CREDIT,
      amount: Money.fromMinorUnits(50000n, Currency.DOP),
      balanceBefore: Money.fromMinorUnits(
        100000n,
        Currency.DOP,
      ),
      balanceAfter: Money.fromMinorUnits(
        150000n,
        Currency.DOP,
      ),
      description: 'Depósito bancario',
      reference: 'REF-001',
    });
  });

  it('debe convertir un movimiento de dominio a persistencia', () => {
    const entity = TransactionMapper.toPersistence(transaction);

    expect(entity).toBeInstanceOf(TransactionOrmEntity);
    expect(entity.id).toBe(transaction.id);
    expect(entity.accountId).toBe(transaction.accountId);
    expect(entity.type).toBe(TransactionType.CREDIT);
    expect(entity.currency).toBe(Currency.DOP);
    expect(entity.amount).toBe('50000');
    expect(entity.balanceBefore).toBe('100000');
    expect(entity.balanceAfter).toBe('150000');
    expect(entity.description).toBe('Depósito bancario');
    expect(entity.reference).toBe('REF-001');
  });

  it('debe reconstruir un movimiento conservando su identidad', () => {
    const entity = TransactionMapper.toPersistence(transaction);

    const restored = TransactionMapper.toDomain(entity);

    expect(restored).toBeInstanceOf(Transaction);
    expect(restored.id).toBe(transaction.id);
    expect(restored.createdAt).toEqual(transaction.createdAt);
  });

  it('debe conservar todos los datos durante la conversión de ida y vuelta', () => {
    const entity = TransactionMapper.toPersistence(transaction);

    const restored = TransactionMapper.toDomain(entity);

    expect(
      TransactionMapper.toPersistence(restored),
    ).toEqual(entity);
  });

  it('debe rechazar movimientos persistidos con saldos inconsistentes', () => {
    const entity = TransactionMapper.toPersistence(transaction);

    entity.balanceAfter = '999999';

    expect(() =>
      TransactionMapper.toDomain(entity),
    ).toThrow(InconsistentBalanceError);
  });

  it('debe reconstruir movimientos sin referencia externa', () => {
    const entity = TransactionMapper.toPersistence(transaction);

    entity.reference = null;

    const restored = TransactionMapper.toDomain(entity);

    expect(restored.reference).toBeNull();
  });
});