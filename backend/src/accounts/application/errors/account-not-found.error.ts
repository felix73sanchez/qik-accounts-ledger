export class AccountNotFoundError extends Error {
  constructor() {
    super('La cuenta bancaria no existe');

    this.name = 'AccountNotFoundError';
  }
}