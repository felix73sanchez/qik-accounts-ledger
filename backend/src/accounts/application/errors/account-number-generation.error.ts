export class AccountNumberGenerationError extends Error {
  constructor() {
    super('No fue posible generar un número de cuenta');

    this.name = 'AccountNumberGenerationError';
  }
}