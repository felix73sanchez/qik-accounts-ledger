export class InvalidTransactionAmountError extends Error {
  constructor() {
    super('El importe de la transacción debe ser mayor que cero');
    this.name = 'InvalidTransactionAmountError';
  }
}