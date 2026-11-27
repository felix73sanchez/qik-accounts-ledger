import { AccountStatus } from '../enums/account-status.enum.js';

export class InvalidAccountStatusError extends Error {
  constructor(status: AccountStatus) {
    super(`La operación no está permitida para el estado ${status}`);
    this.name = 'InvalidAccountStatusError';
  }
}