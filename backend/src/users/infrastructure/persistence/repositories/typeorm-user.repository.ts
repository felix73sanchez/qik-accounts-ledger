import type {
  Repository,
  FindOptionsWhere,
} from 'typeorm';

import type { User } from '../../../domain/entities/user.entity.js';
import type { UserRepository } from '../../../domain/repositories/user.repository.js';
import { UserOrmEntity } from '../entities/user.orm-entity.js';
import { UserMapper } from '../mappers/user.mapper.js';

export class TypeOrmUserRepository
  implements UserRepository
{
  constructor(
    private readonly repository: Repository<UserOrmEntity>,
  ) {}

  async findById(id: string): Promise<User | null> {
    return this.findOne({ id });
  }

  async findByEmail(email: string): Promise<User | null> {
    return this.findOne({
      email: email.trim().toLowerCase(),
    });
  }

  async save(user: User): Promise<void> {
    const entity = UserMapper.toPersistence(user);

    await this.repository.save(entity);
  }

  // Recupera las propiedades necesarias del dominio.
  private async findOne(
    where: FindOptionsWhere<UserOrmEntity>,
  ): Promise<User | null> {
    const entity = await this.repository.findOne({
      where,
      select: {
        id: true,
        email: true,
        passwordHash: true,
        createdAt: true,
      },
    });

    return entity
      ? UserMapper.toDomain(entity)
      : null;
  }
}