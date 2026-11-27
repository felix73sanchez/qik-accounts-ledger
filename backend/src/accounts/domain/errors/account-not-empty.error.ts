export class AccountNotEmptyError extends Error {
  constructor() {
    super('No se puede cerrar una cuenta con saldo disponible');
    this.name = 'AccountNotEmptyError';
  }
}