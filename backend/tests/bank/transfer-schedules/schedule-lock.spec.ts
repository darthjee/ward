import { Account } from '../../../src/bank/entities/account.entity.js';
import { TransferSchedule } from '../../../src/bank/entities/transfer-schedule.entity.js';
import { lockSchedule } from '../../../src/bank/transfer-schedules/schedule-lock.js';

// Lock order: the schedule row first (by id alone), then the accounts in ascending id order.

const ALICE = { kind: 'user', userId: 7 } as const;

function fakeManager(schedule: object | null, owned: number[]) {
  const reads: Array<[string, number, string]> = [];
  const repository = (name: string) => ({
    findOne: async ({ where, lock }: { where: { id: number }; lock: { mode: string } }) => {
      reads.push([name, where.id, lock.mode]);
      if (name === 'schedule') return schedule;
      return owned.includes(where.id) ? { id: where.id } : null;
    },
  });
  const manager = {
    getRepository: (entity: unknown) => {
      if (entity === TransferSchedule) return repository('schedule');
      if (entity === Account) return repository('account');
      throw new Error('unexpected entity');
    },
  };

  return { manager: manager as never, reads };
}

describe('lockSchedule', () => {
  it('locks the schedule, then every wanted account in ascending id order', async () => {
    const { manager, reads } = fakeManager({ id: 1, sourceAccountId: 9, destinationAccountId: 2 }, [2, 9]);

    const { accounts } = await lockSchedule(manager, ALICE, 1, [5, undefined, 9]);

    expect(reads).toEqual([
      ['schedule', 1, 'pessimistic_write'],
      ['account', 2, 'pessimistic_read'],
      ['account', 5, 'pessimistic_read'],
      ['account', 9, 'pessimistic_read'],
    ]);
    expect([...accounts.keys()]).toEqual([2, 9]);
  });

  it.each([
    ['a missing schedule', null],
    ['a source of another owner', { id: 1, sourceAccountId: 9, destinationAccountId: 2 }],
  ])('answers 404 for %s', async (_label, schedule) => {
    const { manager } = fakeManager(schedule, [2]);

    await expect(lockSchedule(manager, ALICE, 1)).rejects.toMatchObject({ status: 404 });
  });
});
