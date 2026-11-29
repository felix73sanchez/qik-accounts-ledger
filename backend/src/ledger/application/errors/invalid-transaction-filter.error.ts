export class InvalidTransactionFilterError extends Error {
  constructor(message: string) {
    super(message);

    this.name = 'InvalidTransactionFilterError';
  }
}