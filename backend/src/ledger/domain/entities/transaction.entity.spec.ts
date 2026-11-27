import { randomUUID } from 'node:crypto';
import { Transaction } from './transaction.entity.js';
import { TransactionType } from '../enums/transaction-type.enum.js';
import { Money } from '../../../shared/domain/value-objects/money.js';
import { Currency } from '../../../shared/domain/enums/currency.enum.js';
import { CurrencyMismatchError } from '../../../shared/domain/errors/currency-mismatch.error.js';
import { InvalidTransactionError } from '../errors/invalid-transaction.error.js';
import { InconsistentBalanceError } from '../errors/inconsistent-balance.error.js';

describe('Transaction', () => {
  let accountId: string;
  let balanceBefore: Money;
  let amount: Money;

  beforeEach(() => {
    accountId = randomUUID();
    balanceBefore = Money.fromMinorUnits(100000n, Currency.DOP);
    amount = Money.fromMinorUnits(50000n, Currency.DOP);
  });

  // Genera los datos de una transacción válida.
  const createValidProps = () => ({
    accountId,
    type: TransactionType.CREDIT,
    amount,
    balanceBefore,
    balanceAfter: balanceBefore.add(amount),
    description: 'Depósito bancario',
  });

  describe('Creación de transacciones', () => {
    it('debe crear una transacción de crédito válida', () => {
      const transaction = Transaction.create(createValidProps());

      expect(transaction.id).toBeDefined();
      expect(transaction.accountId).toBe(accountId);
      expect(transaction.type).toBe(TransactionType.CREDIT);
      expect(transaction.amount.amount).toBe(50000n);
      expect(transaction.balanceBefore.amount).toBe(100000n);
      expect(transaction.balanceAfter.amount).toBe(150000n);
      expect(transaction.isCredit()).toBe(true);
      expect(transaction.isDebit()).toBe(false);
    });

    it('debe crear una transacción de débito válida', () => {
      const transaction = Transaction.create({
        ...createValidProps(),
        type: TransactionType.DEBIT,
        balanceAfter: balanceBefore.subtract(amount),
      });

      expect(transaction.isDebit()).toBe(true);
      expect(transaction.isCredit()).toBe(false);
      expect(transaction.balanceAfter.amount).toBe(50000n);
    });

    it('debe generar identificadores diferentes para cada movimiento', () => {
      const first = Transaction.create(createValidProps());
      const second = Transaction.create(createValidProps());

      expect(first.id).not.toBe(second.id);
    });

    it('debe registrar la fecha de creación', () => {
      const transaction = Transaction.create(createValidProps());

      expect(transaction.createdAt).toBeInstanceOf(Date);
    });
  });

  describe('Validación de importes', () => {
    it('debe rechazar transacciones con importe cero', () => {
      expect(() =>
        Transaction.create({
          ...createValidProps(),
          amount: Money.zero(Currency.DOP),
        }),
      ).toThrow(InvalidTransactionError);
    });

    it('debe rechazar transacciones con importe negativo', () => {
      expect(() =>
        Transaction.create({
          ...createValidProps(),
          amount: Money.fromMinorUnits(-50000n, Currency.DOP),
        }),
      ).toThrow(InvalidTransactionError);
    });

    it('debe rechazar transacciones en una moneda diferente', () => {
      expect(() =>
        Transaction.create({
          ...createValidProps(),
          amount: Money.fromMinorUnits(50000n, Currency.USD),
        }),
      ).toThrow(CurrencyMismatchError);
    });
  });

  describe('Consistencia financiera', () => {
    it('debe rechazar créditos con un saldo resultante incorrecto', () => {
      expect(() =>
        Transaction.create({
          ...createValidProps(),
          balanceAfter: Money.fromMinorUnits(200000n, Currency.DOP),
        }),
      ).toThrow(InconsistentBalanceError);
    });

    it('debe rechazar débitos con un saldo resultante incorrecto', () => {
      expect(() =>
        Transaction.create({
          ...createValidProps(),
          type: TransactionType.DEBIT,
          balanceAfter: Money.fromMinorUnits(90000n, Currency.DOP),
        }),
      ).toThrow(InconsistentBalanceError);
    });

    it('debe rechazar un saldo anterior negativo', () => {
      expect(() =>
        Transaction.create({
          ...createValidProps(),
          balanceBefore: Money.fromMinorUnits(-1000n, Currency.DOP),
        }),
      ).toThrow(InvalidTransactionError);
    });

    it('debe rechazar un saldo posterior negativo', () => {
      expect(() =>
        Transaction.create({
          ...createValidProps(),
          balanceAfter: Money.fromMinorUnits(-1000n, Currency.DOP),
        }),
      ).toThrow(InvalidTransactionError);
    });

    it('debe rechazar un saldo posterior en otra moneda', () => {
      expect(() =>
        Transaction.create({
          ...createValidProps(),
          balanceAfter: Money.fromMinorUnits(150000n, Currency.USD),
        }),
      ).toThrow(InconsistentBalanceError);
    });
  });

  describe('Validación de datos', () => {
    it('debe rechazar un tipo de transacción inválido', () => {
      expect(() =>
        Transaction.create({
          ...createValidProps(),
          type: 'UNKNOWN' as TransactionType,
        }),
      ).toThrow(InvalidTransactionError);
    });

    it('debe rechazar una descripción vacía', () => {
      expect(() =>
        Transaction.create({
          ...createValidProps(),
          description: '',
        }),
      ).toThrow(InvalidTransactionError);
    });

    it('debe rechazar una descripción que solo contenga espacios', () => {
      expect(() =>
        Transaction.create({
          ...createValidProps(),
          description: '   ',
        }),
      ).toThrow(InvalidTransactionError);
    });

    it('debe eliminar los espacios externos de la descripción', () => {
      const transaction = Transaction.create({
        ...createValidProps(),
        description: '  Depósito bancario  ',
      });

      expect(transaction.description).toBe('Depósito bancario');
    });

    it('debe permitir registrar una referencia externa', () => {
      const transaction = Transaction.create({
        ...createValidProps(),
        reference: 'REF-000001',
      });

      expect(transaction.reference).toBe('REF-000001');
    });

    it('debe permitir crear una transacción sin referencia externa', () => {
      const transaction = Transaction.create(createValidProps());

      expect(transaction.reference).toBeNull();
    });
  });

  describe('Encapsulamiento', () => {
    it('debe proteger la fecha de creación de modificaciones externas', () => {
      const transaction = Transaction.create(createValidProps());
      const originalTimestamp = transaction.createdAt.getTime();

      const externalDate = transaction.createdAt;
      externalDate.setFullYear(2000);

      expect(transaction.createdAt.getTime()).toBe(originalTimestamp);
    });
  });
});