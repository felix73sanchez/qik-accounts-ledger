import { Field, InputType } from '@nestjs/graphql';
import { IsEnum } from 'class-validator';

import { Currency } from '../../../shared/domain/enums/currency.enum.js';
import { AccountType } from '../../domain/enums/account-type.enum.js';

@InputType()
export class CreateAccountInput {
  @Field(() => AccountType)
  @IsEnum(AccountType, { message: 'El tipo de cuenta no es válido' })
  type: AccountType;

  @Field(() => Currency)
  @IsEnum(Currency, { message: 'La moneda no es válida' })
  currency: Currency;
}
