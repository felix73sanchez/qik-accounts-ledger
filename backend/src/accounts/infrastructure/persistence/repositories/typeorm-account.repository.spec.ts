import { randomUUID } from 'node:crypto';

import { describe, it, expect, beforeEach, jest } from '@jest/globals';

import type { Repository, FindOptionsWhere,
  FindOneOptions,
  FindManyOptions, } from 'typeorm';

import { TypeOrmAccountRepository } from './typeorm-account.repository.js';

import { AccountOrmEntity } from '../entities/account.orm-entity.js';
import { AccountMapper } from '../mappers/account.mapper.js';

import { Account } from '../../../domain/entities/account.entity.js';
import { AccountType } from '../../../domain/enums/account-type.enum.js';

import { Currency } from '../../../../shared/domain/enums/currency.enum.js';


describe('TypeOrmAccountRepository', () => {
  let repository: TypeOrmAccountRepository;
  let account: Account;
  let entity: AccountOrmEntity;

  const ormRepository = {
  findOneBy: jest.fn<
    (
      where: FindOptionsWhere<AccountOrmEntity>,
    ) => Promise<AccountOrmEntity | null>
  >(),

  findOne: jest.fn<
    (
      options: FindOneOptions<AccountOrmEntity>,
    ) => Promise<AccountOrmEntity | null>
  >(),

  find: jest.fn<
    (
      options: FindManyOptions<AccountOrmEntity>,
    ) => Promise<AccountOrmEntity[]>
  >(),

  existsBy: jest.fn<
    (
      where: FindOptionsWhere<AccountOrmEntity>,
    ) => Promise<boolean>
  >(),

  save: jest.fn<
    (entity: AccountOrmEntity) => Promise<AccountOrmEntity>
  >(),

  manager: {
    queryRunner: {
      isTransactionActive: false,
    },
  },
};

  beforeEach(() => {
    // Reinicia los mocks para garantizar el aislamiento.
    jest.resetAllMocks();

    ormRepository.manager.queryRunner.isTransactionActive = false;

    account = Account.create({
      userId: randomUUID(),
      accountNumber: '1000000001',
      type: AccountType.SAVINGS,
      currency: Currency.DOP,
    });

    entity = AccountMapper.toPersistence(account);

    repository = new TypeOrmAccountRepository(
      ormRepository as unknown as Repository<AccountOrmEntity>,
    );
  });

  describe('Búsqueda por identificador', () => {
    it('debe recuperar una cuenta existente', async () => {
      ormRepository.findOneBy.mockResolvedValue(entity);

      const result = await repository.findById(account.id);

      expect(result).toBeInstanceOf(Account);
      expect(result?.id).toBe(account.id);

      expect(ormRepository.findOneBy).toHaveBeenCalledWith({
        id: account.id,
      });
    });

    it('debe retornar null cuando la cuenta no existe', async () => {
      ormRepository.findOneBy.mockResolvedValue(null);

      const result = await repository.findById(randomUUID());

      expect(result).toBeNull();
    });
  });

  describe('Búsqueda con bloqueo pesimista', () => {
    it('debe recuperar una cuenta con bloqueo exclusivo', async () => {
      ormRepository.manager.queryRunner.isTransactionActive = true;

      ormRepository.findOne.mockResolvedValue(entity);

      const result = await repository.findByIdForUpdate(
        account.id,
      );

      expect(result?.id).toBe(account.id);

      expect(ormRepository.findOne).toHaveBeenCalledWith({
        where: { id: account.id },
        lock: {
          mode: 'pessimistic_write',
        },
      });
    });

    it('debe rechazar el bloqueo fuera de una transacción activa', async () => {
      await expect(
        repository.findByIdForUpdate(account.id),
      ).rejects.toThrow(
        'Esta operación requiere una transacción activa',
      );

      expect(ormRepository.findOne).not.toHaveBeenCalled();
    });
  });

  describe('Búsqueda por usuario', () => {
    it('debe recuperar las cuentas de un usuario', async () => {
      ormRepository.find.mockResolvedValue([entity]);

      const result = await repository.findByUserId(
        account.userId,
      );

      expect(result).toHaveLength(1);
      expect(result[0]).toBeInstanceOf(Account);
      expect(result[0].userId).toBe(account.userId);
    });

    it('debe retornar una lista vacía cuando el usuario no tiene cuentas', async () => {
      ormRepository.find.mockResolvedValue([]);

      const result = await repository.findByUserId(
        account.userId,
      );

      expect(result).toEqual([]);
    });
  });

  describe('Búsqueda por número de cuenta', () => {
    it('debe recuperar una cuenta por su número bancario', async () => {
      ormRepository.findOneBy.mockResolvedValue(entity);

      const result = await repository.findByAccountNumber(
        account.accountNumber,
      );

      expect(result?.accountNumber).toBe(
        account.accountNumber,
      );
    });
  });

  describe('Comprobación de existencia', () => {
    it('debe indicar que un número de cuenta existe', async () => {
      ormRepository.existsBy.mockResolvedValue(true);

      const result = await repository.existsByAccountNumber(
        account.accountNumber,
      );

      expect(result).toBe(true);
    });

    it('debe indicar que un número de cuenta no existe', async () => {
      ormRepository.existsBy.mockResolvedValue(false);

      const result = await repository.existsByAccountNumber(
        '9999999999',
      );

      expect(result).toBe(false);
    });
  });

  describe('Persistencia de cuentas', () => {
    it('debe convertir y persistir una entidad de dominio', async () => {
      ormRepository.save.mockResolvedValue(entity);

      await repository.save(account);

      expect(ormRepository.save).toHaveBeenCalledWith(
        AccountMapper.toPersistence(account),
      );
    });

    it('debe propagar los errores de persistencia', async () => {
      ormRepository.save.mockRejectedValue(
        new Error('Error de persistencia'),
      );

      await expect(
        repository.save(account),
      ).rejects.toThrow('Error de persistencia');
    });
  });
});