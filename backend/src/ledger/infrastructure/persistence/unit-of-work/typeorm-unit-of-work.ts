import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';

import { DataSource } from 'typeorm';

import type {
  UnitOfWork,
  TransactionContext,
} from '../../../application/ports/unit-of-work.port.js';

import { AccountOrmEntity } from '../../../../accounts/infrastructure/persistence/entities/account.orm-entity.js';

import { TypeOrmAccountRepository } from '../../../../accounts/infrastructure/persistence/repositories/typeorm-account.repository.js';

import { TransactionOrmEntity } from '../entities/transaction.orm-entity.js';

import { TypeOrmTransactionRepository } from '../repositories/typeorm-transaction.repository.js';

@Injectable()
export class TypeOrmUnitOfWork implements UnitOfWork {
  constructor(
    @InjectDataSource()
    private readonly dataSource: DataSource,
  ) {}

  async execute<T>(
    operation: (context: TransactionContext) => Promise<T>,
  ): Promise<T> {
    return this.dataSource.transaction(
      'READ COMMITTED',
      async (manager) => {
        // Crea el repositorio de cuentas dentro de la transacción.
        const accounts = new TypeOrmAccountRepository(
          manager.getRepository(AccountOrmEntity),
        );

        // Crea el repositorio de movimientos dentro de la transacción.
        const transactions = new TypeOrmTransactionRepository(
          manager.getRepository(TransactionOrmEntity),
        );

        // Ejecuta la operación utilizando el contexto transaccional.
        return operation({
          accounts,
          transactions,
        });
      },
    );
  }
}