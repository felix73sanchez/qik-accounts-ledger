export class InvalidIdempotencyKeyError extends Error {
  constructor() {
    super('La clave de idempotencia no es válida');

    this.name = 'InvalidIdempotencyKeyError';
  }
}