import { randomUUID } from 'node:crypto';
import { Money } from '../../../shared/domain/value-objects/money.js';
import { TransactionType } from '../enums/transaction-type.enum.js';
import { InvalidTransactionError } from '../errors/invalid-transaction.error.js';
import { InconsistentBalanceError } from '../errors/inconsistent-balance.error.js';

interface CreateTransactionProps {
  accountId: string;
  type: TransactionType;
  amount: Money;
  balanceBefore: Money;
  balanceAfter: Money;
  description: string;
  reference?: string;
}

interface RehydrateTransactionProps
  extends CreateTransactionProps {
  id: string;
  createdAt: Date;
}

export class Transaction {
  private constructor(
    public readonly id: string,
    public readonly accountId: string,
    public readonly type: TransactionType,
    public readonly amount: Money,
    public readonly balanceBefore: Money,
    public readonly balanceAfter: Money,
    public readonly description: string,
    public readonly reference: string | null,
    private readonly _createdAt: Date,
  ) {}

static create(props: CreateTransactionProps): Transaction {
  this.validate(props);

  return new Transaction(
    randomUUID(),
    props.accountId,
    props.type,
    props.amount,
    props.balanceBefore,
    props.balanceAfter,
    props.description.trim(),
    props.reference?.trim() || null,
    new Date(),
  );
}

// Reconstruye un movimiento conservando su identidad original.
static rehydrate(
  props: RehydrateTransactionProps,
): Transaction {
  this.validate(props);

  return new Transaction(
    props.id,
    props.accountId,
    props.type,
    props.amount,
    props.balanceBefore,
    props.balanceAfter,
    props.description,
    props.reference ?? null,
    new Date(props.createdAt),
  );
}

// Garantiza la validez y consistencia financiera del movimiento.
private static validate(
  props: CreateTransactionProps,
): void {
  if (!props.amount.isPositive()) {
    throw new InvalidTransactionError(
      'El importe de la transacción debe ser mayor que cero',
    );
  }

  if (!Object.values(TransactionType).includes(props.type)) {
    throw new InvalidTransactionError(
      'El tipo de transacción no es válido',
    );
  }

  if (!props.description.trim()) {
    throw new InvalidTransactionError(
      'La descripción de la transacción es obligatoria',
    );
  }

  if (
    props.balanceBefore.isNegative() ||
    props.balanceAfter.isNegative()
  ) {
    throw new InvalidTransactionError(
      'Los saldos de la transacción no pueden ser negativos',
    );
  }

  const expectedBalance =
    props.type === TransactionType.CREDIT
      ? props.balanceBefore.add(props.amount)
      : props.balanceBefore.subtract(props.amount);

  if (!expectedBalance.equals(props.balanceAfter)) {
    throw new InconsistentBalanceError();
  }
}

  get createdAt(): Date {
    return new Date(this._createdAt);
  }

  isCredit(): boolean {
    return this.type === TransactionType.CREDIT;
  }

  isDebit(): boolean {
    return this.type === TransactionType.DEBIT;
  }
}