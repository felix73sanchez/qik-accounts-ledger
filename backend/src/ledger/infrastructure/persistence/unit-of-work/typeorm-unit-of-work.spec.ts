import {
  describe,
  it,
  expect,
  beforeEach,
  jest,
} from '@jest/globals';

import type {
  DataSource,
  EntityManager,
  Repository,
} from 'typeorm';

import { TypeOrmUnitOfWork } from './typeorm-unit-of-work.js';

import type { TransactionContext } from '../../../application/ports/unit-of-work.port.js';

import { AccountOrmEntity } from '../../../../accounts/infrastructure/persistence/entities/account.orm-entity.js';

import { TypeOrmAccountRepository } from '../../../../accounts/infrastructure/persistence/repositories/typeorm-account.repository.js';

import { TransactionOrmEntity } from '../entities/transaction.orm-entity.js';

import { TypeOrmTransactionRepository } from '../repositories/typeorm-transaction.repository.js';

describe('TypeOrmUnitOfWork', () => {
  let unitOfWork: TypeOrmUnitOfWork;

  const accountOrmRepository =
    {} as Repository<AccountOrmEntity>;

  const transactionOrmRepository =
    {} as Repository<TransactionOrmEntity>;

  const manager = {
    getRepository: jest.fn<
      (
        entity:
          | typeof AccountOrmEntity
          | typeof TransactionOrmEntity,
      ) =>
        | Repository<AccountOrmEntity>
        | Repository<TransactionOrmEntity>
    >(),
  };

  const dataSource = {
    transaction: jest.fn<
      (
        isolationLevel: 'READ COMMITTED',
        operation: (manager: EntityManager) => Promise<unknown>,
      ) => Promise<unknown>
    >(),
  };

  beforeEach(() => {
    // Reinicia los mocks antes de cada prueba.
    jest.resetAllMocks();

    // Devuelve el repositorio correspondiente a cada entidad.
    manager.getRepository.mockImplementation((entity) => {
      if (entity === AccountOrmEntity) {
        return accountOrmRepository;
      }

      return transactionOrmRepository;
    });

    // Simula la ejecución del callback transaccional.
    dataSource.transaction.mockImplementation(
      async (_isolationLevel, operation) => {
        return operation(
          manager as unknown as EntityManager,
        );
      },
    );

    unitOfWork = new TypeOrmUnitOfWork(
      dataSource as unknown as DataSource,
    );
  });

  describe('Contexto transaccional', () => {
    it('debe ejecutar la operación dentro de una transacción', async () => {
      await unitOfWork.execute(async () => {
        return 'OK';
      });

      expect(dataSource.transaction).toHaveBeenCalledTimes(1);

      expect(dataSource.transaction).toHaveBeenCalledWith(
        'READ COMMITTED',
        expect.any(Function),
      );
    });

    it('debe obtener ambos repositorios desde el administrador transaccional', async () => {
      await unitOfWork.execute(async () => {
        return 'OK';
      });

      expect(manager.getRepository).toHaveBeenCalledWith(
        AccountOrmEntity,
      );

      expect(manager.getRepository).toHaveBeenCalledWith(
        TransactionOrmEntity,
      );

      expect(manager.getRepository).toHaveBeenCalledTimes(2);
    });

    it('debe proporcionar los repositorios al contexto de trabajo', async () => {
      const operation = jest.fn<
        (context: TransactionContext) => Promise<void>
      >();

      operation.mockResolvedValue(undefined);

      await unitOfWork.execute(operation);

      expect(operation).toHaveBeenCalledWith({
        accounts: expect.any(TypeOrmAccountRepository),
        transactions: expect.any(TypeOrmTransactionRepository),
      });

      expect(operation).toHaveBeenCalledTimes(1);
    });

    it('debe crear repositorios independientes para cada unidad de trabajo', async () => {
      const firstContext = await unitOfWork.execute(
        async (context) => context,
      );

      const secondContext = await unitOfWork.execute(
        async (context) => context,
      );

      expect(firstContext.accounts).not.toBe(
        secondContext.accounts,
      );

      expect(firstContext.transactions).not.toBe(
        secondContext.transactions,
      );
    });
  });

  describe('Resultado de la operación', () => {
    it('debe retornar el resultado proporcionado por la operación', async () => {
      const expectedResult = {
        id: 'transaction-id',
        status: 'COMPLETED',
      };

      const result = await unitOfWork.execute(
        async () => expectedResult,
      );

      expect(result).toEqual(expectedResult);
    });
  });

  describe('Manejo de errores', () => {
    it('debe propagar los errores ocurridos durante la operación', async () => {
      const error = new Error(
        'No fue posible registrar el movimiento',
      );

      await expect(
        unitOfWork.execute(async () => {
          throw error;
        }),
      ).rejects.toBe(error);
    });

    it('debe propagar los errores de la infraestructura transaccional', async () => {
      const error = new Error(
        'No fue posible iniciar la transacción',
      );

      dataSource.transaction.mockRejectedValue(error);

      const operation = jest.fn<
        (context: TransactionContext) => Promise<void>
      >();

      await expect(
        unitOfWork.execute(operation),
      ).rejects.toBe(error);

      expect(operation).not.toHaveBeenCalled();
    });
  });
});