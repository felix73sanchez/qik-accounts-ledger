import {
  describe,
  it,
  expect,
  beforeEach,
  jest,
} from '@jest/globals';

import type { Repository } from 'typeorm';

import { User } from '../../../domain/entities/user.entity.js';

import { UserOrmEntity } from '../entities/user.orm-entity.js';

import { UserMapper } from '../mappers/user.mapper.js';

import { TypeOrmUserRepository } from './typeorm-user.repository.js';

describe('TypeOrmUserRepository', () => {
  let repository: TypeOrmUserRepository;
  let user: User;
  let entity: UserOrmEntity;

  const ormRepository = {
    findOne: jest.fn<
      Repository<UserOrmEntity>['findOne']
    >(),

    save: jest.fn<
      (entity: UserOrmEntity) => Promise<UserOrmEntity>
    >(),
  };

  beforeEach(() => {
    jest.resetAllMocks();

    user = User.create({
      email: 'client@example.com',
      passwordHash: 'simulated-password-hash',
    });

    entity = UserMapper.toPersistence(user);

    repository = new TypeOrmUserRepository(
      ormRepository as unknown as Repository<UserOrmEntity>,
    );
  });

  it('debe recuperar un usuario por su identificador', async () => {
    ormRepository.findOne.mockResolvedValue(entity);

    const result = await repository.findById(user.id);

    expect(result).toBeInstanceOf(User);
    expect(result?.id).toBe(user.id);

    expect(ormRepository.findOne).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: user.id },
      }),
    );
  });

  it('debe recuperar un usuario por su correo electrónico normalizado', async () => {
    ormRepository.findOne.mockResolvedValue(entity);

    const result = await repository.findByEmail(
      ' CLIENT@EXAMPLE.COM ',
    );

    expect(result?.email).toBe(user.email);

    expect(ormRepository.findOne).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          email: 'client@example.com',
        },
      }),
    );
  });

  it('debe retornar null cuando el usuario no existe', async () => {
    ormRepository.findOne.mockResolvedValue(null);

    const result = await repository.findByEmail(
      'unknown@example.com',
    );

    expect(result).toBeNull();
  });

  it('debe seleccionar explícitamente el hash de la contraseña', async () => {
    ormRepository.findOne.mockResolvedValue(entity);

    await repository.findByEmail(user.email);

    expect(ormRepository.findOne).toHaveBeenCalledWith(
      expect.objectContaining({
        select: {
          id: true,
          email: true,
          passwordHash: true,
          createdAt: true,
        },
      }),
    );
  });

  it('debe persistir una entidad de dominio', async () => {
    ormRepository.save.mockResolvedValue(entity);

    await repository.save(user);

    expect(ormRepository.save).toHaveBeenCalledWith(
      UserMapper.toPersistence(user),
    );
  });

  it('debe propagar los errores de persistencia', async () => {
    ormRepository.save.mockRejectedValue(
      new Error('Error de persistencia'),
    );

    await expect(
      repository.save(user),
    ).rejects.toThrow('Error de persistencia');
  });
});