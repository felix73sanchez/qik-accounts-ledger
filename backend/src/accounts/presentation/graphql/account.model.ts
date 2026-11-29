import {
  Field,
  GraphQLISODateTime,
  ID,
  ObjectType,
  registerEnumType,
} from '@nestjs/graphql';

import '../../../shared/presentation/graphql/currency.enum.js';
import { Currency } from '../../../shared/domain/enums/currency.enum.js';
import type { Account } from '../../domain/entities/account.entity.js';
import { AccountStatus } from '../../domain/enums/account-status.enum.js';
import { AccountType } from '../../domain/enums/account-type.enum.js';

registerEnumType(AccountType, { name: 'AccountType' });
registerEnumType(AccountStatus, { name: 'AccountStatus' });

@ObjectType('Account')
export class AccountModel {
  @Field(() => ID)
  id: string;

  @Field()
  accountNumber: string;

  @Field(() => AccountType)
  type: AccountType;

  @Field(() => Currency)
  currency: Currency;

  @Field(() => AccountStatus)
  status: AccountStatus;

  @Field({ description: 'Saldo en unidades monetarias menores' })
  balance: string;

  @Field(() => GraphQLISODateTime)
  createdAt: Date;

  @Field(() => GraphQLISODateTime)
  updatedAt: Date;
}

export function toAccountModel(account: Account): AccountModel {
  return {
    id: account.id,
    accountNumber: account.accountNumber,
    type: account.type,
    currency: account.currency,
    status: account.status,
    balance: account.balance.amount.toString(),
    createdAt: account.createdAt,
    updatedAt: account.updatedAt,
  };
}
