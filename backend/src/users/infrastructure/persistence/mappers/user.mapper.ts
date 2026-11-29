import { User } from '../../../domain/entities/user.entity.js';

import { UserOrmEntity } from '../entities/user.orm-entity.js';

export class UserMapper {
  // Reconstruye una entidad de dominio.
  static toDomain(entity: UserOrmEntity): User {
    return User.rehydrate({
      id: entity.id,
      email: entity.email,
      passwordHash: entity.passwordHash,
      createdAt: entity.createdAt,
    });
  }

  // Convierte el usuario para su persistencia.
  static toPersistence(user: User): UserOrmEntity {
    const entity = new UserOrmEntity();

    entity.id = user.id;
    entity.email = user.email;
    entity.passwordHash = user.passwordHash;
    entity.createdAt = user.createdAt;

    return entity;
  }
}