import { randomUUID } from 'node:crypto';
import { Money } from '../../../shared/domain/value-objects/money.js';
import { Currency } from '../../../shared/domain/enums/currency.enum.js';
import { AccountType } from '../enums/account-type.enum.js';
import { AccountStatus } from '../enums/account-status.enum.js';
import { InsufficientFundsError } from '../errors/insufficient-funds.error.js';
import { InvalidTransactionAmountError } from '../errors/invalid-transaction-amount.error.js';
import { InvalidAccountStatusError } from '../errors/invalid-account-status.error.js';
import { AccountNotEmptyError } from '../errors/account-not-empty.error.js';

interface CreateAccountProps {
  userId: string;
  accountNumber: string;
  type: AccountType;
  currency: Currency;
}

export class Account {
  private constructor(
    public readonly id: string,
    public readonly userId: string,
    public readonly accountNumber: string,
    public readonly type: AccountType,
    private _balance: Money,
    private _status: AccountStatus,
    private readonly _createdAt: Date,
    private _updatedAt: Date,
  ) {}

  // Crea una cuenta bancaria con saldo cero y estado activo.
  static create(props: CreateAccountProps): Account {
    const now = new Date();

    return new Account(
      randomUUID(),
      props.userId,
      props.accountNumber,
      props.type,
      Money.zero(props.currency),
      AccountStatus.ACTIVE,
      now,
      now,
    );
  }

  get balance(): Money {
    return this._balance;
  }

  get currency(): Currency {
    return this._balance.currency;
  }

  get status(): AccountStatus {
    return this._status;
  }

  get createdAt(): Date {
    return new Date(this._createdAt);
  }

  get updatedAt(): Date {
    return new Date(this._updatedAt);
  }

  isActive(): boolean {
    return this._status === AccountStatus.ACTIVE;
  }

  // Incrementa el saldo de la cuenta.
  credit(amount: Money): void {
    this.ensureActive();
    this.ensurePositiveAmount(amount);

    this._balance = this._balance.add(amount);
    this.touch();
  }

  // Reduce el saldo si existen fondos suficientes.
  debit(amount: Money): void {
    this.ensureActive();
    this.ensurePositiveAmount(amount);

    const newBalance = this._balance.subtract(amount);

    if (newBalance.isNegative()) {
      throw new InsufficientFundsError();
    }

    this._balance = newBalance;
    this.touch();
  }

  // Bloquea una cuenta activa.
  block(): void {
    this.ensureActive();

    this._status = AccountStatus.BLOCKED;
    this.touch();
  }

  // Reactiva una cuenta bloqueada.
  activate(): void {
    if (this._status !== AccountStatus.BLOCKED) {
      throw new InvalidAccountStatusError(this._status);
    }

    this._status = AccountStatus.ACTIVE;
    this.touch();
  }

  // Cierra una cuenta activa que no tenga saldo disponible.
  close(): void {
    this.ensureActive();

    if (!this._balance.isZero()) {
      throw new AccountNotEmptyError();
    }

    this._status = AccountStatus.CLOSED;
    this.touch();
  }

  private ensureActive(): void {
    if (!this.isActive()) {
      throw new InvalidAccountStatusError(this._status);
    }
  }

  private ensurePositiveAmount(amount: Money): void {
    if (!amount.isPositive()) {
      throw new InvalidTransactionAmountError();
    }
  }

  private touch(): void {
    this._updatedAt = new Date();
  }
}