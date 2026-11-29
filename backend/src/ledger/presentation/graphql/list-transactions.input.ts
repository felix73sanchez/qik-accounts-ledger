import { Field, GraphQLISODateTime, ID, InputType, Int } from '@nestjs/graphql';
import {
  IsDate,
  IsEnum,
  IsInt,
  IsOptional,
  IsUUID,
  Max,
  Min,
} from 'class-validator';

import './transaction-type.enum.js';
import { MAX_LIMIT } from '../../../shared/application/utils/pagination.js';
import { TransactionType } from '../../domain/enums/transaction-type.enum.js';

@InputType()
export class ListTransactionsInput {
  @Field(() => ID)
  @IsUUID('4', { message: 'El identificador de la cuenta no es válido' })
  accountId: string;

  @Field(() => TransactionType, { nullable: true })
  @IsOptional()
  @IsEnum(TransactionType, { message: 'El tipo de transacción no es válido' })
  type?: TransactionType | null;

  @Field(() => GraphQLISODateTime, { nullable: true })
  @IsOptional()
  @IsDate({ message: 'La fecha inicial no es válida' })
  from?: Date | null;

  @Field(() => GraphQLISODateTime, { nullable: true })
  @IsOptional()
  @IsDate({ message: 'La fecha final no es válida' })
  to?: Date | null;

  @Field(() => Int, { nullable: true })
  @IsOptional()
  @IsInt({ message: 'La página debe ser un entero' })
  @Min(1, { message: 'La página debe ser mayor o igual a uno' })
  page?: number | null;

  @Field(() => Int, { nullable: true })
  @IsOptional()
  @IsInt({ message: 'El límite debe ser un entero' })
  @Min(1, { message: 'El límite debe ser mayor o igual a uno' })
  @Max(MAX_LIMIT, { message: 'El límite excede el máximo permitido' })
  limit?: number | null;
}
