import { NotFoundException } from '@nestjs/common';
import { lockPairAccounts, lockPairRows, lockTransfer, lockTransferAccounts } from '../../../../src/bank/transfers/transfer-locks.js';
import { buildAccount, PERSONAL } from '../../../support/bank/account.js';
import { createInMemoryBankRepos } from '../../../support/bank/in-memory/in-memory-bank-repos.js';
import { ReconciliationQuery } from '../../../support/bank/in-memory/in-memory-reconciliation.query.js';

interface Options {
  where: { id: number; userId: number };
  lock: { mode: string };
}

describe('lockTransferAccounts', () => {
  const setup = (existing: number[]) => {
    const findOne = jest.fn(async ({ where }: Options) => (existing.includes(where.id) ? buildAccount({ id: where.id }) : null));
    const manager = { getRepository: () => ({ findOne }) };

    return { manager: manager as never, findOne };
  };

  it.each([
    ['A to B', 3, 9],
    ['B to A', 9, 3],
  ])('share-locks in ascending id order (%s)', async (_label, sourceId, destinationId) => {
    const { manager, findOne } = setup([3, 9]);

    const locked = await lockTransferAccounts(manager, PERSONAL, sourceId, destinationId);

    expect(findOne.mock.calls.map(([options]) => options.where.id)).toEqual([3, 9]);
    expect(findOne.mock.calls.map(([options]) => options.lock.mode)).toEqual(['pessimistic_read', 'pessimistic_read']);
    expect(findOne.mock.calls.every(([options]) => options.where.userId === 7)).toBe(true);
    expect(locked.source?.id).toBe(sourceId);
    expect(locked.destination?.id).toBe(destinationId);
  });

  it('orders numerically', async () => {
    const { manager, findOne } = setup([9, 10]);

    await lockTransferAccounts(manager, PERSONAL, 10, 9);

    expect(findOne.mock.calls.map(([options]) => options.where.id)).toEqual([9, 10]);
  });

  it('returns null for an account that is gone', async () => {
    const { manager } = setup([3]);

    await expect(lockTransferAccounts(manager, PERSONAL, 3, 9)).resolves.toMatchObject({ destination: null });
    await expect(lockTransferAccounts(manager, PERSONAL, 9, 3)).resolves.toMatchObject({ source: null });
  });
});

describe('lockPairAccounts', () => {
  const setup = (existing: number[]) => {
    const findOne = jest.fn(async ({ where }: Options) => (existing.includes(where.id) ? buildAccount({ id: where.id }) : null));
    const manager = { getRepository: () => ({ findOne }) };

    return { manager: manager as never, findOne };
  };

  it.each<[string, [number, number]]>([
    ['ascending input', [9, 10]],
    ['descending input', [10, 9]],
  ])('locks for update in ascending id order (%s)', async (_label, ids) => {
    const { manager, findOne } = setup([9, 10]);

    const locked = await lockPairAccounts(manager, PERSONAL, ids);

    expect(findOne.mock.calls.map(([options]) => options.where.id)).toEqual([9, 10]);
    expect(findOne.mock.calls.map(([options]) => options.lock.mode)).toEqual(['pessimistic_write', 'pessimistic_write']);
    expect(findOne.mock.calls.every(([options]) => options.where.userId === 7)).toBe(true);
    expect([...locked.keys()]).toEqual([9, 10]);
    expect(locked.get(10)?.id).toBe(10);
  });

  it('answers the uniform 404 for an account that is gone', async () => {
    const { manager } = setup([3]);

    await expect(lockPairAccounts(manager, PERSONAL, [3, 9])).rejects.toBeInstanceOf(NotFoundException);
  });
});

describe('lockTransfer', () => {
  it.each([[{ id: 4 }], [null]])('reads the transfer row for update (%o)', async (found) => {
    const findOne = jest.fn(async () => found);
    const manager = { getRepository: () => ({ findOne }) };

    await expect(lockTransfer(manager as never, 4)).resolves.toBe(found);
    expect(findOne).toHaveBeenCalledWith({ where: { id: 4 }, lock: { mode: 'pessimistic_write' } });
  });
});

describe('lockPairRows', () => {
  it('locks one row per call, in ascending transaction id, and leaves out a missing row', async () => {
    const repos = createInMemoryBankRepos();
    const query = new ReconciliationQuery(repos.reconciliations as never, repos.transactions as never);
    const row = await repos.transactions.save(repos.transactions.create({ accountId: 3, date: '2026-03-01', amount: 5n }));
    ReconciliationQuery.lockCalls = [];

    const locked = await lockPairRows({} as never, query as never, [
      { id: row.id + 1, accountId: 9 },
      { id: row.id, accountId: 3 },
    ]);

    expect(ReconciliationQuery.lockCalls).toEqual([[row.id], [row.id + 1]]);
    expect([...locked.keys()]).toEqual([row.id]);
  });
});
