import { randomUUID } from 'node:crypto';
import { Money } from '../../../shared/domain/value-objects/money.js';
import { TransactionType } from '../enums/transaction-type.enum.js';
import { InvalidTransactionError } from '../errors/invalid-transaction.error.js';
import { InconsistentBalanceError } from '../errors/inconsistent-balance.error.js';
import { InvalidIdempotencyKeyError } from '../errors/invalid-idempotency-key.error.js';

interface CreateTransactionProps {
  accountId: string;
  type: TransactionType;
  amount: Money;
  balanceBefore: Money;
  balanceAfter: Money;
  description: string;
  reference?: string;
  idempotencyKey: string;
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
    public readonly idempotencyKey: string,
    private readonly _createdAt: Date,
  ) {}

  // Crea un nuevo movimiento financiero.
  static create(
    props: CreateTransactionProps,
  ): Transaction {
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
      props.idempotencyKey.toLowerCase(),
      new Date(),
    );
  }

  // Reconstruye un movimiento existente desde persistencia.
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
      props.idempotencyKey.toLowerCase(),
      new Date(props.createdAt),
    );
  }

  // Valida el formato UUID de la clave de idempotencia.
  static validateIdempotencyKey(key: string): void {
    const uuidPattern =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

    if (
      typeof key !== 'string' ||
      !uuidPattern.test(key)
    ) {
      throw new InvalidIdempotencyKeyError();
    }
  }

  // Valida las invariantes del movimiento financiero.
  private static validate(
    props: CreateTransactionProps,
  ): void {
    this.validateIdempotencyKey(
      props.idempotencyKey,
    );

    if (!props.amount.isPositive()) {
      throw new InvalidTransactionError(
        'El importe de la transacción debe ser mayor que cero',
      );
    }

    if (
      !Object.values(TransactionType).includes(props.type)
    ) {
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