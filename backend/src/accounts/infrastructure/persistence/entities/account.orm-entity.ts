import {
  Entity,
  PrimaryColumn,
  Column,
  Index,
  Check,
  ManyToOne,
  JoinColumn,
} from 'typeorm';

import { AccountType } from '../../../domain/enums/account-type.enum.js';
import { AccountStatus } from '../../../domain/enums/account-status.enum.js';
import { Currency } from '../../../../shared/domain/enums/currency.enum.js';
import { UserOrmEntity } from '../../../../users/infrastructure/persistence/entities/user.orm-entity.js';

@Entity('accounts')
@Index('idx_accounts_user_id', ['userId'])
@Check('chk_accounts_balance', '"balance" >= 0')
export class AccountOrmEntity {
  @PrimaryColumn('uuid')
  id!: string;

  @Column({
    name: 'user_id',
    type: 'uuid',
  })
  userId!: string;

@ManyToOne(() => UserOrmEntity, {
  nullable: false,
  onDelete: 'RESTRICT',
})
@JoinColumn({
  name: 'user_id',
})
user!: UserOrmEntity;

  @Column({
    name: 'account_number',
    type: 'varchar',
    length: 20,
    unique: true,
  })
  accountNumber!: string;

  @Column({
    type: 'enum',
    enum: AccountType,
    enumName: 'account_type',
  })
  type!: AccountType;

  @Column({
    type: 'enum',
    enum: AccountStatus,
    enumName: 'account_status',
  })
  status!: AccountStatus;

  @Column({
    type: 'enum',
    enum: Currency,
    enumName: 'currency',
  })
  currency!: Currency;

  @Column({
    type: 'bigint',
    default: '0',
  })
  balance!: string;

  @Column({
    name: 'created_at',
    type: 'timestamptz',
  })
  createdAt!: Date;

  @Column({
    name: 'updated_at',
    type: 'timestamptz',
  })
  updatedAt!: Date;
}