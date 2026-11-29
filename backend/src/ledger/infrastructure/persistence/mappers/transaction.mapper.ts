import { Transaction } from '../../../domain/entities/transaction.entity.js';
import { TransactionOrmEntity } from '../entities/transaction.orm-entity.js';
import { Money } from '../../../../shared/domain/value-objects/money.js';

export class TransactionMapper {
  // Reconstruye un movimiento financiero desde persistencia.
  static toDomain(entity: TransactionOrmEntity): Transaction {
    return Transaction.rehydrate({
      id: entity.id,
      accountId: entity.accountId,
      type: entity.type,

      amount: Money.fromMinorUnits(
        BigInt(entity.amount),
        entity.currency,
      ),

      balanceBefore: Money.fromMinorUnits(
        BigInt(entity.balanceBefore),
        entity.currency,
      ),

      balanceAfter: Money.fromMinorUnits(
        BigInt(entity.balanceAfter),
        entity.currency,
      ),

      description: entity.description,
      reference: entity.reference ?? undefined,
      createdAt: entity.createdAt,
      idempotencyKey: entity.idempotencyKey,
    });
  }

  // Prepara un movimiento financiero para su persistencia.
  static toPersistence(
    transaction: Transaction,
  ): TransactionOrmEntity {
    const entity = new TransactionOrmEntity();

    entity.id = transaction.id;
    entity.accountId = transaction.accountId;
    entity.type = transaction.type;

    entity.currency = transaction.amount.currency;
    entity.amount = transaction.amount.amount.toString();

    entity.balanceBefore =
      transaction.balanceBefore.amount.toString();

    entity.balanceAfter =
      transaction.balanceAfter.amount.toString();

    entity.description = transaction.description;
    entity.reference = transaction.reference;
    entity.createdAt = transaction.createdAt;
    entity.idempotencyKey = transaction.idempotencyKey;

    return entity;
  }
}