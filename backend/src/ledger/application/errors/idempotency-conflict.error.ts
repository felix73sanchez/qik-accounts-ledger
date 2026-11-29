export class IdempotencyConflictError extends Error {
  constructor() {
    super(
      'La clave de idempotencia ya fue utilizada con datos diferentes',
    );

    this.name = 'IdempotencyConflictError';
  }
}