import {
  describe,
  it,
  expect,
} from '@jest/globals';

import { User } from '../../../domain/entities/user.entity.js';

import { UserOrmEntity } from '../entities/user.orm-entity.js';

import { UserMapper } from './user.mapper.js';

describe('UserMapper', () => {
  const user = User.create({
    email: 'client@example.com',
    passwordHash: 'simulated-password-hash',
  });

  it('debe convertir un usuario a persistencia', () => {
    const entity = UserMapper.toPersistence(user);

    expect(entity).toBeInstanceOf(UserOrmEntity);
    expect(entity.id).toBe(user.id);
    expect(entity.email).toBe(user.email);
    expect(entity.passwordHash).toBe(user.passwordHash);
    expect(entity.createdAt).toEqual(user.createdAt);
  });

  it('debe reconstruir un usuario desde persistencia', () => {
    const entity = UserMapper.toPersistence(user);

    const restored = UserMapper.toDomain(entity);

    expect(restored).toBeInstanceOf(User);
    expect(restored.id).toBe(user.id);
    expect(restored.email).toBe(user.email);
    expect(restored.passwordHash).toBe(user.passwordHash);
    expect(restored.createdAt).toEqual(user.createdAt);
  });

  it('debe conservar los datos durante la conversión de ida y vuelta', () => {
    const entity = UserMapper.toPersistence(user);

    const restored = UserMapper.toDomain(entity);

    expect(
      UserMapper.toPersistence(restored),
    ).toEqual(entity);
  });
});