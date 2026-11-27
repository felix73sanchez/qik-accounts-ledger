export class CurrencyMismatchError extends Error {
  constructor(expected: string, received: string) {
    super(
      `La moneda no coincide: esperado ${expected}, recibido ${received}`,
    );

    this.name = 'CurrencyMismatchError';
  }
}