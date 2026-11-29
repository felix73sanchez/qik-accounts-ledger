import {
  Entity,
  PrimaryColumn,
  Column,
  Index,
  Check,
  ManyToOne,
  JoinColumn,
} from 'typeorm';

import { TransactionType } from '../../../domain/enums/transaction-type.enum.js';
import { Currency } from '../../../../shared/domain/enums/currency.enum.js';
import { AccountOrmEntity } from '../../../../accounts/infrastructure/persistence/entities/account.orm-entity.js';

@Entity('transactions')
@Index('idx_transactions_account_date', ['accountId', 'createdAt'])
@Index('idx_transactions_account_type_date', [
  'accountId',
  'type',
  'createdAt',
])
@Index(
  'uq_transactions_account_idempotency',
  ['accountId', 'idempotencyKey'],
  { unique: true },
)
@Check('chk_transactions_amount', '"amount" > 0')
@Check(
  'chk_transactions_balance_before',
  '"balance_before" >= 0',
)
@Check(
  'chk_transactions_balance_after',
  '"balance_after" >= 0',
)
@Check(
  'chk_transactions_balance_consistency',
  `(
    ("type" = 'CREDIT' AND
      "balance_after" = "balance_before" + "amount")
    OR
    ("type" = 'DEBIT' AND
      "balance_after" = "balance_before" - "amount")
  )`,
)
export class TransactionOrmEntity {
  @PrimaryColumn('uuid')
  id!: string;

  @Column({
    name: 'account_id',
    type: 'uuid',
  })
  accountId!: string;

  @ManyToOne(() => AccountOrmEntity, {
    nullable: false,
    onDelete: 'RESTRICT',
  })
  @JoinColumn({ name: 'account_id' })
  account!: AccountOrmEntity;

  @Column({
    type: 'enum',
    enum: TransactionType,
    enumName: 'transaction_type',
  })
  type!: TransactionType;

  @Column({
    type: 'enum',
    enum: Currency,
    enumName: 'currency',
  })
  currency!: Currency;

  @Column({ type: 'bigint' })
  amount!: string;

  @Column({
    name: 'balance_before',
    type: 'bigint',
  })
  balanceBefore!: string;

  @Column({
    name: 'balance_after',
    type: 'bigint',
  })
  balanceAfter!: string;

  @Column({
    type: 'varchar',
    length: 255,
  })
  description!: string;

  @Column({
    type: 'varchar',
    length: 100,
    nullable: true,
  })
  reference!: string | null;

  @Column({
  name: 'idempotency_key',
  type: 'uuid',
  })
  idempotencyKey!: string;

  @Column({
    name: 'created_at',
    type: 'timestamptz',
  })
  createdAt!: Date;
}