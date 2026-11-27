export class InsufficientFundsError extends Error {
  constructor() {
    super('La cuenta no dispone de fondos suficientes');
    this.name = 'InsufficientFundsError';
  }
}