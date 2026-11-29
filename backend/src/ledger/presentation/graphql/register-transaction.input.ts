import { Field, ID, InputType } from '@nestjs/graphql';
import {
  IsEnum,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
} from 'class-validator';

import '../../../shared/presentation/graphql/currency.enum.js';
import './transaction-type.enum.js';
import { InvalidTransactionAmountError } from '../../../accounts/domain/errors/invalid-transaction-amount.error.js';
import { Currency } from '../../../shared/domain/enums/currency.enum.js';
import { Money } from '../../../shared/domain/value-objects/money.js';
import { MAX_PERSISTED_MINOR_UNITS } from '../../../shared/domain/value-objects/persisted-money-limit.js';
import { TransactionType } from '../../domain/enums/transaction-type.enum.js';
import {
  MAX_TRANSACTION_DESCRIPTION_LENGTH,
  MAX_TRANSACTION_REFERENCE_LENGTH,
} from '../../domain/types/transaction-text-limits.js';

const amountPattern = /^[1-9][0-9]{0,18}$/;

@InputType()
export class RegisterTransactionInput {
  @Field(() => ID)
  @IsUUID('4', { message: 'El identificador de la cuenta no es válido' })
  accountId: string;

  @Field(() => ID)
  @IsUUID('all', { message: 'La clave de idempotencia debe ser un UUID' })
  idempotencyKey: string;

  @Field(() => TransactionType)
  @IsEnum(TransactionType, { message: 'El tipo de transacción no es válido' })
  type: TransactionType;

  @Field(() => Currency)
  @IsEnum(Currency, { message: 'La moneda no es válida' })
  currency: Currency;

  @Field({
    description: 'Importe entero positivo en unidades monetarias menores',
  })
  @Matches(amountPattern, {
    message: 'El importe debe ser un entero positivo en unidades menores',
  })
  amount: string;

  @Field()
  @Matches(/\S/, { message: 'La descripción de la transacción es obligatoria' })
  @MaxLength(MAX_TRANSACTION_DESCRIPTION_LENGTH, {
    message: 'La descripción de la transacción excede la longitud permitida',
  })
  description: string;

  @Field(() => String, { nullable: true })
  @IsOptional()
  @IsString({ message: 'La referencia de la transacción no es válida' })
  @MaxLength(MAX_TRANSACTION_REFERENCE_LENGTH, {
    message: 'La referencia de la transacción excede la longitud permitida',
  })
  reference?: string | null;
}

export function toTransactionAmount(value: string, currency: Currency): Money {
  if (!amountPattern.test(value)) {
    throw new InvalidTransactionAmountError(
      'El importe debe ser un entero positivo en unidades menores',
    );
  }
  const amount = BigInt(value);
  if (amount > MAX_PERSISTED_MINOR_UNITS) {
    throw new InvalidTransactionAmountError(
      'El importe excede el máximo permitido',
    );
  }
  return Money.fromMinorUnits(amount, currency);
}
