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
    // El importe de un movimiento debe ser positivo.
    if (!props.amount.isPositive()) {
      throw new InvalidTransactionError(
        'El importe de la transacción debe ser mayor que cero',
      );
    }

    // Verifica que el tipo de movimiento sea válido.
    if (!Object.values(TransactionType).includes(props.type)) {
      throw new InvalidTransactionError(
        'El tipo de transacción no es válido',
      );
    }

    // El concepto del movimiento no puede estar vacío.
    if (!props.description.trim()) {
      throw new InvalidTransactionError(
        'La descripción de la transacción es obligatoria',
      );
    }

    // Los saldos de la cuenta no pueden ser negativos.
    if (
      props.balanceBefore.isNegative() ||
      props.balanceAfter.isNegative()
    ) {
      throw new InvalidTransactionError(
        'Los saldos de la transacción no pueden ser negativos',
      );
    }

    // Calcula el saldo esperado según el tipo de movimiento.
    const expectedBalance =
      props.type === TransactionType.CREDIT
        ? props.balanceBefore.add(props.amount)
        : props.balanceBefore.subtract(props.amount);

    // Garantiza la consistencia financiera del movimiento.
    if (!expectedBalance.equals(props.balanceAfter)) {
      throw new InconsistentBalanceError();
    }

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