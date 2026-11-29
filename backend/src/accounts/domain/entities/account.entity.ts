import { randomUUID } from 'node:crypto';
import { MAX_PERSISTED_MINOR_UNITS } from '../../../shared/domain/value-objects/persisted-money-limit.js';
import { Money } from '../../../shared/domain/value-objects/money.js';
import { Currency } from '../../../shared/domain/enums/currency.enum.js';
import { AccountType } from '../enums/account-type.enum.js';
import { AccountStatus } from '../enums/account-status.enum.js';
import { InsufficientFundsError } from '../errors/insufficient-funds.error.js';
import { InvalidTransactionAmountError } from '../errors/invalid-transaction-amount.error.js';
import { InvalidAccountStatusError } from '../errors/invalid-account-status.error.js';
import { AccountNotEmptyError } from '../errors/account-not-empty.error.js';
import { InvalidAccountError } from '../errors/invalid-account.error.js';

interface CreateAccountProps {
  userId: string;
  accountNumber: string;
  type: AccountType;
  currency: Currency;
}

interface RehydrateAccountProps {
  id: string;
  userId: string;
  accountNumber: string;
  type: AccountType;
  balance: Money;
  status: AccountStatus;
  createdAt: Date;
  updatedAt: Date;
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

  // Reconstruye una cuenta conservando su identidad y estado original.
static rehydrate(props: RehydrateAccountProps): Account {
  if (props.balance.isNegative()) {
    throw new InvalidAccountError(
      'El saldo de la cuenta no puede ser negativo',
    );
  }

  if (!Object.values(AccountStatus).includes(props.status)) {
    throw new InvalidAccountError(
      'El estado de la cuenta no es válido',
    );
  }

  if (!Object.values(AccountType).includes(props.type)) {
    throw new InvalidAccountError(
      'El tipo de cuenta no es válido',
    );
  }

  if (
    props.status === AccountStatus.CLOSED &&
    !props.balance.isZero()
  ) {
    throw new InvalidAccountError(
      'Una cuenta cerrada no puede tener saldo disponible',
    );
  }

  return new Account(
    props.id,
    props.userId,
    props.accountNumber,
    props.type,
    props.balance,
    props.status,
    new Date(props.createdAt),
    new Date(props.updatedAt),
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

    const newBalance = this._balance.add(amount);
    if (newBalance.amount > MAX_PERSISTED_MINOR_UNITS) {
      throw new InvalidTransactionAmountError('El saldo excede el máximo permitido');
    }
    this._balance = newBalance;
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