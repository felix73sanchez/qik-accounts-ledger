import { randomUUID } from 'node:crypto';
import {
  describe,
  it,
  expect,
  beforeEach,
} from '@jest/globals';
import { Transaction } from './transaction.entity.js';
import { TransactionType } from '../enums/transaction-type.enum.js';
import { InvalidTransactionError } from '../errors/invalid-transaction.error.js';
import { InconsistentBalanceError } from '../errors/inconsistent-balance.error.js';
import { InvalidIdempotencyKeyError } from '../errors/invalid-idempotency-key.error.js';
import { Money } from '../../../shared/domain/value-objects/money.js';
import { Currency } from '../../../shared/domain/enums/currency.enum.js';
import { CurrencyMismatchError } from '../../../shared/domain/errors/currency-mismatch.error.js';

describe('Transaction', () => {
  type TransactionProps = Parameters<
    typeof Transaction.create
  >[0];

  let props: TransactionProps;

  function money(amount: bigint): Money {
    return Money.fromMinorUnits(amount, Currency.DOP);
  }

  beforeEach(() => {
    props = {
      accountId: randomUUID(),
      type: TransactionType.CREDIT,
      amount: money(50000n),
      balanceBefore: money(100000n),
      balanceAfter: money(150000n),
      description: 'Depósito bancario',
      reference: 'REF-001',
      idempotencyKey: randomUUID(),
    };
  });

  describe('Creación de movimientos', () => {
    it('debe crear una transacción de crédito válida', () => {
      const transaction = Transaction.create(props);

      expect(transaction.id).toBeDefined();
      expect(transaction.accountId).toBe(props.accountId);
      expect(transaction.type).toBe(TransactionType.CREDIT);
      expect(transaction.amount.equals(props.amount)).toBe(true);

      expect(transaction.balanceBefore.amount).toBe(100000n);
      expect(transaction.balanceAfter.amount).toBe(150000n);

      expect(transaction.description).toBe(props.description);
      expect(transaction.reference).toBe(props.reference);
      expect(transaction.idempotencyKey).toBe(props.idempotencyKey);
      expect(transaction.createdAt).toBeInstanceOf(Date);
    });

    it('debe crear una transacción de débito válida', () => {
      const transaction = Transaction.create({
        ...props,
        type: TransactionType.DEBIT,
        balanceAfter: money(50000n),
      });

      expect(transaction.isDebit()).toBe(true);
      expect(transaction.balanceAfter.amount).toBe(50000n);
    });

    it('debe generar identificadores únicos', () => {
      const first = Transaction.create(props);
      const second = Transaction.create(props);

      expect(first.id).not.toBe(second.id);
    });

    it('debe normalizar los espacios de la descripción', () => {
      const transaction = Transaction.create({
        ...props,
        description: '  Depósito bancario  ',
      });

      expect(transaction.description).toBe('Depósito bancario');
    });

    it('debe normalizar los espacios de la referencia', () => {
      const transaction = Transaction.create({
        ...props,
        reference: '  REF-001  ',
      });

      expect(transaction.reference).toBe('REF-001');
    });

it('debe permitir movimientos sin referencia', () => {
  const transaction = Transaction.create({
    accountId: props.accountId,
    type: props.type,
    amount: props.amount,
    balanceBefore: props.balanceBefore,
    balanceAfter: props.balanceAfter,
    description: props.description,
    idempotencyKey: props.idempotencyKey,
  });

  expect(transaction.reference).toBeNull();
});

it('debe convertir una referencia vacía en null', () => {
  const transaction = Transaction.create({
    ...props,
    reference: '   ',
  });
      expect(transaction.reference).toBeNull();
    });
  });

  describe('Validaciones financieras', () => {
    it.each([0n, -100n])(
      'debe rechazar un importe inválido de %s',
      (amount) => {
        expect(() =>
          Transaction.create({
            ...props,
            amount: money(amount),
          }),
        ).toThrow(InvalidTransactionError);
      },
    );

    it('debe rechazar un tipo de movimiento inválido', () => {
      expect(() =>
        Transaction.create({
          ...props,
          type: 'INVALID' as TransactionType,
        }),
      ).toThrow(InvalidTransactionError);
    });

    it('debe rechazar una descripción vacía', () => {
      expect(() =>
        Transaction.create({
          ...props,
          description: '   ',
        }),
      ).toThrow(InvalidTransactionError);
    });

    it('debe rechazar un saldo anterior negativo', () => {
      expect(() =>
        Transaction.create({
          ...props,
          balanceBefore: money(-100n),
        }),
      ).toThrow(InvalidTransactionError);
    });

    it('debe rechazar un saldo posterior negativo', () => {
      expect(() =>
        Transaction.create({
          ...props,
          balanceAfter: money(-100n),
        }),
      ).toThrow(InvalidTransactionError);
    });

    it('debe rechazar un crédito con saldo inconsistente', () => {
      expect(() =>
        Transaction.create({
          ...props,
          balanceAfter: money(120000n),
        }),
      ).toThrow(InconsistentBalanceError);
    });

    it('debe rechazar un débito con saldo inconsistente', () => {
      expect(() =>
        Transaction.create({
          ...props,
          type: TransactionType.DEBIT,
          balanceAfter: money(90000n),
        }),
      ).toThrow(InconsistentBalanceError);
    });

    it('debe rechazar un importe con moneda diferente', () => {
      expect(() =>
        Transaction.create({
          ...props,
          amount: Money.fromMinorUnits(
            50000n,
            Currency.USD,
          ),
        }),
      ).toThrow(CurrencyMismatchError);
    });
  });

  describe('Clasificación de movimientos', () => {
    it('debe identificar correctamente un crédito', () => {
      const transaction = Transaction.create(props);

      expect(transaction.isCredit()).toBe(true);
      expect(transaction.isDebit()).toBe(false);
    });

    it('debe identificar correctamente un débito', () => {
      const transaction = Transaction.create({
        ...props,
        type: TransactionType.DEBIT,
        balanceAfter: money(50000n),
      });

      expect(transaction.isDebit()).toBe(true);
      expect(transaction.isCredit()).toBe(false);
    });
  });

  describe('Clave de idempotencia', () => {
    it('debe conservar la clave de idempotencia', () => {
      const transaction = Transaction.create(props);

      expect(transaction.idempotencyKey).toBe(
        props.idempotencyKey,
      );
    });

    it('debe normalizar la clave de idempotencia a minúsculas', () => {
      const transaction = Transaction.create({
        ...props,
        idempotencyKey: props.idempotencyKey.toUpperCase(),
      });

      expect(transaction.idempotencyKey).toBe(
        props.idempotencyKey.toLowerCase(),
      );
    });

    it('debe rechazar una clave de idempotencia inválida', () => {
      expect(() =>
        Transaction.create({
          ...props,
          idempotencyKey: 'invalid-key',
        }),
      ).toThrow(InvalidIdempotencyKeyError);
    });
  });

  describe('Rehidratación e inmutabilidad', () => {
    it('debe conservar la identidad y la clave de idempotencia al rehidratar', () => {
      const original = Transaction.create(props);

      const restored = Transaction.rehydrate({
        ...props,
        id: original.id,
        createdAt: original.createdAt,
      });

      expect(restored.id).toBe(original.id);
      expect(restored.accountId).toBe(original.accountId);
      expect(restored.type).toBe(original.type);
      expect(restored.amount.equals(original.amount)).toBe(true);

      expect(restored.balanceBefore.equals(
        original.balanceBefore,
      )).toBe(true);

      expect(restored.balanceAfter.equals(
        original.balanceAfter,
      )).toBe(true);

      expect(restored.idempotencyKey).toBe(
        original.idempotencyKey,
      );

      expect(restored.createdAt).toEqual(
        original.createdAt,
      );
    });

    it('debe proteger la fecha de modificaciones externas', () => {
      const transaction = Transaction.create(props);

      const originalDate = transaction.createdAt;

      const exposedDate = transaction.createdAt;

      exposedDate.setFullYear(2000);

      expect(transaction.createdAt).toEqual(originalDate);
    });
  });
});