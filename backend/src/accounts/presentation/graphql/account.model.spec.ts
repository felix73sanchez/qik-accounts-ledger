import { describe, expect, it } from '@jest/globals';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';

import { Account } from '../../domain/entities/account.entity.js';
import { AccountType } from '../../domain/enums/account-type.enum.js';
import { Currency } from '../../../shared/domain/enums/currency.enum.js';
import { Money } from '../../../shared/domain/value-objects/money.js';
import { toAccountModel } from './account.model.js';
import { CreateAccountInput } from './create-account.input.js';

describe('Contratos GraphQL de cuentas', () => {
  it('serializa el saldo como unidades menores sin perder precisión ni exponer al propietario', () => {
    const account = Account.create({
      userId: 'private-owner',
      accountNumber: '1234567890',
      type: AccountType.SAVINGS,
      currency: Currency.DOP,
    });
    account.credit(Money.fromMinorUnits(9007199254740993n, Currency.DOP));
    expect(toAccountModel(account)).toEqual({
      id: account.id,
      accountNumber: account.accountNumber,
      type: account.type,
      currency: account.currency,
      status: account.status,
      balance: '9007199254740993',
      createdAt: account.createdAt,
      updatedAt: account.updatedAt,
    });
  });

  it('solo admite tipo de cuenta y moneda válidos', async () => {
    const options = { whitelist: true, forbidNonWhitelisted: true };
    const valid = { type: AccountType.SAVINGS, currency: Currency.DOP };
    await expect(
      validate(plainToInstance(CreateAccountInput, valid), options),
    ).resolves.toEqual([]);
    const invalid = await validate(
      plainToInstance(CreateAccountInput, {
        type: 'OTHER',
        currency: 'EUR',
        userId: 'forged',
        balance: '10',
        status: 'CLOSED',
      }),
      options,
    );
    expect(invalid.map(({ property }) => property).sort()).toEqual([
      'balance',
      'currency',
      'status',
      'type',
      'userId',
    ]);
  });
});
