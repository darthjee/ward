import { buildAccount, PERSONAL } from './account.test-support.js';
import { lockTransferAccounts } from '../transfer-locks.js';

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
