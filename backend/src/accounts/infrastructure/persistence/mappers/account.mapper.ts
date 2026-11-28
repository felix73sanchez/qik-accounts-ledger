import { Account } from '../../../domain/entities/account.entity.js';
import { AccountOrmEntity } from '../entities/account.orm-entity.js';
import { Money } from '../../../../shared/domain/value-objects/money.js';

export class AccountMapper {
  // Convierte una entidad de persistencia en una entidad de dominio.
  static toDomain(entity: AccountOrmEntity): Account {
    return Account.rehydrate({
      id: entity.id,
      userId: entity.userId,
      accountNumber: entity.accountNumber,
      type: entity.type,
      status: entity.status,
      balance: Money.fromMinorUnits(
        BigInt(entity.balance),
        entity.currency,
      ),
      createdAt: entity.createdAt,
      updatedAt: entity.updatedAt,
    });
  }

  // Convierte una entidad de dominio en una entidad de persistencia.
  static toPersistence(account: Account): AccountOrmEntity {
    const entity = new AccountOrmEntity();

    entity.id = account.id;
    entity.userId = account.userId;
    entity.accountNumber = account.accountNumber;
    entity.type = account.type;
    entity.status = account.status;
    entity.currency = account.currency;
    entity.balance = account.balance.amount.toString();
    entity.createdAt = account.createdAt;
    entity.updatedAt = account.updatedAt;

    return entity;
  }
}