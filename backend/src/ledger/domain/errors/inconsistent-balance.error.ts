export class InconsistentBalanceError extends Error {
  constructor() {
    super(
      'El saldo resultante no coincide con el importe de la transacción',
    );

    this.name = 'InconsistentBalanceError';
  }
}