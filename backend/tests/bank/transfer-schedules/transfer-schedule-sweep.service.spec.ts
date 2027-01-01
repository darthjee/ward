import type { Request } from 'express';
import type { ScheduleSweepOutcome } from '../../../src/bank/transfer-schedules/schedule-sweep-failure.js';
import { TransferScheduleSweepService } from '../../../src/bank/transfer-schedules/transfer-schedule-sweep.service.js';
import { transferSweepInvalidation } from '../../../src/bank/transfer-schedules/transfer-sweep-invalidation.js';
import type { OwnerScope } from '../../../src/core/owner/owner-context.js';

const NOW = new Date('2026-03-05T23:59:59Z');
const TODAY = '2026-03-05';
const ALICE: OwnerScope = { kind: 'user', userId: 7 };
const BOB: OwnerScope = { kind: 'user', userId: 8 };
const ORG: OwnerScope = { kind: 'organization', organizationId: 4 };

const outcome = (result: ScheduleSweepOutcome['result'], owner: OwnerScope | null = null): ScheduleSweepOutcome => ({
  result, owner, marked: result !== 'not_marked',
});

function build(outcomes: ScheduleSweepOutcome[], { remaining = 0, step = 0 } = {}) {
  let now = NOW.getTime();
  const ids = outcomes.map((_outcome, index) => index + 1);
  const schedules = {
    find: jest.fn(async (_options: Record<string, unknown>) => ids.map((id) => ({ id }))),
    count: jest.fn(async () => remaining),
  };
  const writer = {
    sweep: jest.fn(async (id: number, _today: string) => {
      now += step;
      return outcomes[id - 1]!;
    }),
  };
  const service = new TransferScheduleSweepService(schedules as never, writer as never, () => new Date(now));

  return { service, schedules, writer };
}

describe('TransferScheduleSweepService', () => {
  it('takes at most 100 unswept active schedules, never-swept first, then by id', async () => {
    const { service, schedules } = build([]);

    await service.sweep();

    const options = schedules.find.mock.calls[0]![0] as {
      where: Array<{ status: string }>; order: object; take: number;
    };

    expect(options.take).toBe(100);
    expect(Object.entries(options.order)).toEqual([['lastSweptOn', 'ASC'], ['id', 'ASC']]);
    expect(options.where.map(({ status }) => status)).toEqual(['active', 'active']);
    expect(schedules.count).toHaveBeenCalledWith({ where: options.where });
  });

  it('handles the schedules one at a time, with the day the call started', async () => {
    const { service, writer } = build([outcome('nothing_due'), outcome('nothing_due')], { step: 2000 });

    await service.sweep();

    expect(writer.sweep.mock.calls).toEqual([[1, TODAY], [2, TODAY]]);
  });

  it('counts the outcomes and reports the distinct owners written', async () => {
    const { service } = build([
      outcome('generated', ALICE), outcome('generated', ALICE), outcome('suppressed', ORG), outcome('failed', BOB),
      outcome('nothing_due'), outcome('not_marked'),
    ], { remaining: 1 });

    await expect(service.sweep()).resolves.toEqual({
      counts: { processed: 5, generated: 2, suppressed: 1, failed: 1, has_more: true },
      owners: [ALICE, ORG, BOB],
    });
  });

  it('answers zero counts and no owners with nothing to sweep', async () => {
    const { service } = build([]);

    await expect(service.sweep()).resolves.toEqual({
      counts: { processed: 0, generated: 0, suppressed: 0, failed: 0, has_more: false },
      owners: [],
    });
  });

  it('stops starting schedules after 60 seconds', async () => {
    const { service, writer } = build(
      [outcome('nothing_due'), outcome('nothing_due'), outcome('nothing_due')],
      { step: 30_000, remaining: 1 },
    );

    const { counts } = await service.sweep();

    expect(writer.sweep).toHaveBeenCalledTimes(2);
    expect(counts).toMatchObject({ processed: 2, has_more: true });
  });
});

describe('transferSweepInvalidation', () => {
  const paths = (invalidatedOwners?: OwnerScope[]) => transferSweepInvalidation({ invalidatedOwners } as Request);

  it('gives /bank once for any personal owner and one path per organization', () => {
    expect(paths([ALICE, ORG, BOB, { kind: 'organization', organizationId: 9 }]))
      .toEqual(['/bank', '/orgs/4/bank', '/orgs/9/bank']);
  });

  it.each([undefined, []])('gives nothing for %p', (owners) => {
    expect(paths(owners)).toEqual([]);
  });
});
