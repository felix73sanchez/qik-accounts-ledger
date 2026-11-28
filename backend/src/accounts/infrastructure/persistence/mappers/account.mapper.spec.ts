import { randomUUID } from 'node:crypto';

import { AccountMapper } from './account.mapper.js';
import { AccountOrmEntity } from '../entities/account.orm-entity.js';
import { Account } from '../../../domain/entities/account.entity.js';
import { AccountType } from '../../../domain/enums/account-type.enum.js';
import { AccountStatus } from '../../../domain/enums/account-status.enum.js';
import { Currency } from '../../../../shared/domain/enums/currency.enum.js';
import { Money } from '../../../../shared/domain/value-objects/money.js';

describe('AccountMapper', () => {
  let account: Account;

  beforeEach(() => {
    account = Account.create({
      userId: randomUUID(),
      accountNumber: '1000000001',
      type: AccountType.SAVINGS,
      currency: Currency.DOP,
    });

    account.credit(
      Money.fromMinorUnits(150075n, Currency.DOP),
    );

    account.block();
  });

  it('debe convertir una cuenta de dominio a persistencia', () => {
    const entity = AccountMapper.toPersistence(account);

    expect(entity).toBeInstanceOf(AccountOrmEntity);
    expect(entity.id).toBe(account.id);
    expect(entity.userId).toBe(account.userId);
    expect(entity.accountNumber).toBe(account.accountNumber);
    expect(entity.type).toBe(account.type);
    expect(entity.balance).toBe('150075');
    expect(entity.currency).toBe(Currency.DOP);
    expect(entity.status).toBe(AccountStatus.BLOCKED);
    expect(entity.createdAt).toEqual(account.createdAt);
    expect(entity.updatedAt).toEqual(account.updatedAt);
  });

  it('debe reconstruir una cuenta desde persistencia', () => {
    const entity = AccountMapper.toPersistence(account);

    const restored = AccountMapper.toDomain(entity);

    expect(restored).toBeInstanceOf(Account);
    expect(restored.id).toBe(account.id);
    expect(restored.balance.amount).toBe(150075n);
    expect(restored.status).toBe(AccountStatus.BLOCKED);
  });

  it('debe conservar todas las propiedades durante la conversión de ida y vuelta', () => {
    const entity = AccountMapper.toPersistence(account);
    const restored = AccountMapper.toDomain(entity);
    const result = AccountMapper.toPersistence(restored);

    expect(result).toEqual(entity);
  });

  it('debe convertir importes grandes sin perder precisión', () => {
    const largeAmount = 9007199254740993n;

    const entity = AccountMapper.toPersistence(account);
    entity.balance = largeAmount.toString();

    const restored = AccountMapper.toDomain(entity);

    expect(restored.balance.amount).toBe(largeAmount);
  });
});