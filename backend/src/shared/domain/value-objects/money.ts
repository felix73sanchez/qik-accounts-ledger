export class Money {
  private constructor(
    public readonly amount: bigint,
    public readonly currency: string,
  ) {}

  static fromMinorUnits(
    amount: bigint,
    currency: string,
  ): Money {
    return new Money(amount, currency);
  }

  static zero(currency: string): Money {
    return new Money(0n, currency);
  }

  equals(other: Money): boolean {
    return (
      this.amount === other.amount &&
      this.currency === other.currency
    );
  }
}