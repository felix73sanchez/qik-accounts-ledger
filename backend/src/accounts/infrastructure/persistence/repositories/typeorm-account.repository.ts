import type { Repository } from 'typeorm';

import type { Account } from '../../../domain/entities/account.entity.js';
import type { AccountRepository } from '../../../domain/repositories/account.repository.js';
import { AccountOrmEntity } from '../entities/account.orm-entity.js';
import { AccountMapper } from '../mappers/account.mapper.js';

export class TypeOrmAccountRepository
  implements AccountRepository
{
  constructor(
    private readonly repository: Repository<AccountOrmEntity>,
  ) {}

  // Recupera una cuenta por su identificador.
  async findById(id: string): Promise<Account | null> {
    const entity = await this.repository.findOneBy({ id });

    return entity
      ? AccountMapper.toDomain(entity)
      : null;
  }

  // Recupera una cuenta con bloqueo exclusivo para su modificación.
  async findByIdForUpdate(
    id: string,
  ): Promise<Account | null> {
    if (
      !this.repository.manager.queryRunner?.isTransactionActive
    ) {
      throw new Error(
        'Esta operación requiere una transacción activa',
      );
    }

    const entity = await this.repository.findOne({
      where: { id },
      lock: {
        mode: 'pessimistic_write',
      },
    });

    return entity
      ? AccountMapper.toDomain(entity)
      : null;
  }

  // Recupera todas las cuentas pertenecientes a un usuario.
  async findByUserId(userId: string): Promise<Account[]> {
    const entities = await this.repository.find({
      where: { userId },
      order: {
        createdAt: 'DESC',
        id: 'DESC',
      },
    });

    return entities.map((entity) =>
      AccountMapper.toDomain(entity),
    );
  }

  // Recupera una cuenta mediante su número bancario.
  async findByAccountNumber(
    accountNumber: string,
  ): Promise<Account | null> {
    const entity = await this.repository.findOneBy({
      accountNumber,
    });

    return entity
      ? AccountMapper.toDomain(entity)
      : null;
  }

  // Comprueba si existe una cuenta con el número proporcionado.
  async existsByAccountNumber(
    accountNumber: string,
  ): Promise<boolean> {
    return this.repository.existsBy({
      accountNumber,
    });
  }

  // Persiste una cuenta nueva o actualiza una existente.
  async save(account: Account): Promise<void> {
    const entity = AccountMapper.toPersistence(account);

    await this.repository.save(entity);
  }
}