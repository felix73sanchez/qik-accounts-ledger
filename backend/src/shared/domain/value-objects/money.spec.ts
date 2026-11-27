import { Money } from './money.js';
import { Currency } from '../enums/currency.enum.js';
import { CurrencyMismatchError } from '../errors/currency-mismatch.error.js';

describe('Money', () => {
  describe('creation', () => {
    it('should create money from minor units', () => {
      const money = Money.fromMinorUnits(
        15075n,
        Currency.DOP,
      );

      expect(money.amount).toBe(15075n);
      expect(money.currency).toBe(Currency.DOP);
    });

    it('should create money with zero amount', () => {
      const money = Money.zero(Currency.DOP);

      expect(money.amount).toBe(0n);
      expect(money.isZero()).toBe(true);
    });

    it('should reject unsupported currencies', () => {
      expect(() =>
        Money.fromMinorUnits(100n, 'EUR' as Currency),
      ).toThrow('Unsupported currency');
    });

    it('should reject non-bigint amounts', () => {
      expect(() =>
        Money.fromMinorUnits(
          100 as unknown as bigint,
          Currency.DOP,
        ),
      ).toThrow('Amount must be a bigint');
    });
  });

  describe('addition', () => {
    it('should add amounts of the same currency', () => {
      const first = Money.fromMinorUnits(10000n, Currency.DOP);
      const second = Money.fromMinorUnits(5000n, Currency.DOP);

      const result = first.add(second);

      expect(result.amount).toBe(15000n);
      expect(result.currency).toBe(Currency.DOP);
    });

    it('should reject addition of different currencies', () => {
      const first = Money.fromMinorUnits(10000n, Currency.DOP);
      const second = Money.fromMinorUnits(5000n, Currency.USD);

      expect(() => first.add(second)).toThrow(
        CurrencyMismatchError,
      );
    });
  });

  describe('subtraction', () => {
    it('should subtract amounts of the same currency', () => {
      const first = Money.fromMinorUnits(10000n, Currency.DOP);
      const second = Money.fromMinorUnits(5000n, Currency.DOP);

      const result = first.subtract(second);

      expect(result.amount).toBe(5000n);
    });

    it('should allow negative monetary values', () => {
      const first = Money.fromMinorUnits(5000n, Currency.DOP);
      const second = Money.fromMinorUnits(10000n, Currency.DOP);

      const result = first.subtract(second);

      expect(result.amount).toBe(-5000n);
      expect(result.isNegative()).toBe(true);
    });

    it('should reject subtraction of different currencies', () => {
      const first = Money.fromMinorUnits(10000n, Currency.DOP);
      const second = Money.fromMinorUnits(5000n, Currency.USD);

      expect(() => first.subtract(second)).toThrow(
        CurrencyMismatchError,
      );
    });
  });

  describe('equality', () => {
    it('should consider equal amounts and currencies equal', () => {
      const first = Money.fromMinorUnits(10000n, Currency.DOP);
      const second = Money.fromMinorUnits(10000n, Currency.DOP);

      expect(first.equals(second)).toBe(true);
    });

    it('should distinguish different amounts', () => {
      const first = Money.fromMinorUnits(10000n, Currency.DOP);
      const second = Money.fromMinorUnits(5000n, Currency.DOP);

      expect(first.equals(second)).toBe(false);
    });

    it('should distinguish different currencies', () => {
      const first = Money.fromMinorUnits(10000n, Currency.DOP);
      const second = Money.fromMinorUnits(10000n, Currency.USD);

      expect(first.equals(second)).toBe(false);
    });
  });

  describe('immutability', () => {
    it('should not modify the original amount', () => {
      const original = Money.fromMinorUnits(10000n, Currency.DOP);
      const deposit = Money.fromMinorUnits(5000n, Currency.DOP);

      const result = original.add(deposit);

      expect(original.amount).toBe(10000n);
      expect(result.amount).toBe(15000n);
      expect(result).not.toBe(original);
    });
  });

  describe('amount classification', () => {
    it('should identify positive amounts', () => {
      const money = Money.fromMinorUnits(100n, Currency.DOP);

      expect(money.isPositive()).toBe(true);
      expect(money.isNegative()).toBe(false);
      expect(money.isZero()).toBe(false);
    });

    it('should identify negative amounts', () => {
      const money = Money.fromMinorUnits(-100n, Currency.DOP);

      expect(money.isPositive()).toBe(false);
      expect(money.isNegative()).toBe(true);
      expect(money.isZero()).toBe(false);
    });

    it('should identify zero amounts', () => {
      const money = Money.zero(Currency.DOP);

      expect(money.isPositive()).toBe(false);
      expect(money.isNegative()).toBe(false);
      expect(money.isZero()).toBe(true);
    });
  });
});