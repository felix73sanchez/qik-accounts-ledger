export class InvalidTransactionAmountError extends Error {
  constructor(message = 'El importe de la transacción debe ser mayor que cero') {
    super(message);
    this.name = 'InvalidTransactionAmountError';
  }
}