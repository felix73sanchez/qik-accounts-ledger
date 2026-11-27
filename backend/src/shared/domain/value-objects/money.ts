import { Currency } from '../enums/currency.enum.js';
import { CurrencyMismatchError } from '../errors/currency-mismatch.error.js';

export class Money {
  private constructor(
    public readonly amount: bigint,
    public readonly currency: Currency,
  ) {}

  static fromMinorUnits(
    amount: bigint,
    currency: Currency,
  ): Money {
    if (typeof amount !== 'bigint') {
      throw new Error('Monto inválido: debe ser un bigint');
    }

    if (!Object.values(Currency).includes(currency)) {
      throw new Error('Moneda inválida');
    }

    return new Money(amount, currency);
  }

  static zero(currency: Currency): Money {
    return Money.fromMinorUnits(0n, currency);
  }

  add(other: Money): Money {
    this.ensureSameCurrency(other);

    return Money.fromMinorUnits(
      this.amount + other.amount,
      this.currency,
    );
  }

  subtract(other: Money): Money {
    this.ensureSameCurrency(other);

    return Money.fromMinorUnits(
      this.amount - other.amount,
      this.currency,
    );
  }

  equals(other: Money): boolean {
    return (
      this.amount === other.amount &&
      this.currency === other.currency
    );
  }

  isPositive(): boolean {
    return this.amount > 0n;
  }

  isNegative(): boolean {
    return this.amount < 0n;
  }

  isZero(): boolean {
    return this.amount === 0n;
  }

  private ensureSameCurrency(other: Money): void {
    if (this.currency !== other.currency) {
      throw new CurrencyMismatchError(
        this.currency,
        other.currency,
      );
    }
  }
}