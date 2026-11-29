import { describe, expect, it, jest } from '@jest/globals';
import { randomUUID } from 'node:crypto';

import { DEFAULT_LIMIT } from '../../../../shared/application/utils/pagination.js';
import { Currency } from '../../../../shared/domain/enums/currency.enum.js';
import { Money } from '../../../../shared/domain/value-objects/money.js';
import type { TransactionRepository } from '../../../application/repositories/transaction.repository.js';
import { Transaction } from '../../../domain/entities/transaction.entity.js';
import { TransactionType } from '../../../domain/enums/transaction-type.enum.js';
import { CachedTransactionRepository } from './cached-transaction.repository.js';

function setup() {
  const accountId = randomUUID();
  const userId = randomUUID();
  const amount = Money.fromMinorUnits(9007199254740993n, Currency.DOP);
  const transaction = Transaction.create({
    accountId,
    type: TransactionType.CREDIT,
    idempotencyKey: randomUUID(),
    description: 'Prueba',
    amount,
    balanceBefore: Money.zero(Currency.DOP),
    balanceAfter: amount,
  });
  const result = {
    items: [transaction],
    total: 1,
    page: 1,
    limit: DEFAULT_LIMIT,
    totalPages: 1,
  };
  const find = jest
    .fn<TransactionRepository['findByAccountId']>()
    .mockResolvedValue(result);
  const source = {
    findById: jest.fn<TransactionRepository['findById']>(),
    findByIdempotencyKey:
      jest.fn<TransactionRepository['findByIdempotencyKey']>(),
    append: jest.fn<TransactionRepository['append']>(),
    findByAccountId: find,
  };
  const data = new Map<string, string>();
  const read = jest.fn(async (key: string) => data.get(key) ?? null);
  const write = jest.fn(async (key: string, value: string) => {
    data.set(key, value);
  });
  const version = jest.fn(async () => ({ userId, total: '1' }));
  const repository = new CachedTransactionRepository(
    source,
    { enabled: true, read, write },
    version,
  );
  return {
    repository,
    data,
    read,
    write,
    find,
    version,
    result,
    userId,
    filter: { accountId, page: 1, limit: DEFAULT_LIMIT },
  };
}

describe('Caché de historial del ledger', () => {
  it('llena una falta y reconstruye una respuesta exacta al acertar', async () => {
    const { repository, find, result, filter } = setup();
    await expect(repository.findByAccountId(filter)).resolves.toEqual(result);
    await expect(repository.findByAccountId(filter)).resolves.toEqual(result);
    expect(find).toHaveBeenCalledTimes(1);
  });

  it('aísla el historial por propietario y versión confirmada', async () => {
    const { repository, find, filter, result, version, userId, write } =
      setup();
    await repository.findByAccountId(filter);
    version.mockResolvedValue({ userId: randomUUID(), total: '1' });
    await repository.findByAccountId(filter);
    version.mockResolvedValue({ userId, total: '2' });
    find.mockResolvedValue({
      ...result,
      items: [result.items[0], result.items[0]],
      total: 2,
    });
    await expect(repository.findByAccountId(filter)).resolves.toMatchObject({
      total: 2,
    });
    expect(find).toHaveBeenCalledTimes(3);
    expect(new Set(write.mock.calls.map(([key]) => key)).size).toBe(3);
  });

  it('no repuebla una versión que cambió mientras PostgreSQL leía la página', async () => {
    const { repository, version, filter, userId, write } = setup();
    version
      .mockResolvedValueOnce({ userId, total: '1' })
      .mockResolvedValueOnce({ userId, total: '2' });
    await repository.findByAccountId(filter);
    expect(write).not.toHaveBeenCalled();
  });

  it('recurre a PostgreSQL si Redis falla y no cachea búsquedas arbitrarias', async () => {
    const { repository, read, write, find, filter, result } = setup();
    read.mockRejectedValue(new Error('Redis no disponible'));
    write.mockRejectedValue(new Error('Redis no disponible'));
    await expect(repository.findByAccountId(filter)).resolves.toEqual(result);
    await repository.findByAccountId({
      ...filter,
      type: TransactionType.CREDIT,
    });
    expect(find).toHaveBeenCalledTimes(2);
    expect(read).toHaveBeenCalledTimes(1);
  });
});
