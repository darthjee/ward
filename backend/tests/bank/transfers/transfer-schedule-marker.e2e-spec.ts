import type { INestApplication } from '@nestjs/common';
import { CONTEXTS } from '../../support/bank/bank-e2e.js';
import { ALICE, base, buildBankTestApp, send } from '../../support/bank/build-bank-test-app.js';
import type { InMemoryBankRepos } from '../../support/bank/in-memory/in-memory-bank-repos.js';
import { TransferCounterpartQuery } from '../../support/bank/in-memory/in-memory-transfer-counterpart.query.js';
import type { RowState } from '../../support/bank/lock-states-e2e.js';
import { createSchedule, scheduleBody, schedulePath } from '../../support/bank/transfer-schedules/transfer-schedules-e2e.js';
import { type Pair, type SideName, transferLockE2e } from '../../support/bank/transfers/transfer-locks-e2e.js';

jest.mock('../../../src/bank/transactions/ledger.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-ledger.query.js'));
jest.mock('../../../src/bank/transactions/bill-link.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-bill-link.query.js'));
jest.mock('../../../src/bank/transactions/payment-generated.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-payment-generated.query.js'));
jest.mock('../../../src/bank/accounts/account-balances.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-ledger.query.js'));
jest.mock('../../../src/bank/reconciliations/reconciliation.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-reconciliation.query.js'));
jest.mock('../../../src/bank/transfers/transfer-counterpart.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-transfer-counterpart.query.js'));
jest.mock('../../../src/bank/transfer-schedules/transfer-schedule.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-transfer-schedule.query.js'));

// `transfer.schedule_id` on a generated pair (seeded: the sweep does not exist yet). The pair
// behaves as a manual one, and its occurrence stays `generated`.

describe('transfer schedule marker (e2e)', () => {
  let app: INestApplication;
  let repos: InMemoryBankRepos;

  beforeAll(async () => {
    ({ app, repos } = await buildBankTestApp());
  }, 30_000);

  afterAll(async () => {
    await app.close();
  });

  describe.each(CONTEXTS)('in the %s context', (_context, orgId) => {
    const { patch, remove, transfer, rowOf, ledger } = transferLockE2e(() => app, () => repos, orgId);

    async function generated(states: Partial<Record<SideName, RowState>> = {}): Promise<Pair & { scheduleId: number }> {
      const pair = await transfer(states);
      const accounts = { source: pair.source.accountId, destination: pair.destination.accountId };
      const { id: scheduleId } = await createSchedule(app, ALICE, orgId, scheduleBody(accounts));
      await repos.transferOccurrences.save(repos.transferOccurrences.create({
        scheduleId, nominalDate: '2026-01-10', periodKey: '2026-01', effectiveDate: '2026-01-12', state: 'generated', transferId: pair.transferId,
      }));

      return { ...pair, scheduleId };
    }

    const occurrenceOf = (scheduleId: number) => repos.transferOccurrences.rows.find((row) => row.scheduleId === scheduleId);
    const rowIn = async (accountId: number, id: number) =>
      (await ledger(accountId)).transactions.find((row: { id: number }) => row.id === id);

    it('marks both sides with one lookup per page, and null on a manual pair', async () => {
      const pair = await generated();
      const manual = await transfer();
      const lookups = TransferCounterpartQuery.calls;

      expect((await rowIn(pair.source.accountId, pair.source.id)).transfer.schedule_id).toBe(pair.scheduleId);
      expect(TransferCounterpartQuery.calls).toBe(lookups + 1);
      expect((await rowIn(pair.destination.accountId, pair.destination.id)).transfer.schedule_id).toBe(pair.scheduleId);
      expect((await rowIn(manual.source.accountId, manual.source.id)).transfer.schedule_id).toBeNull();
    });

    it('mirrors an amount edit and keeps the marker and the occurrence', async () => {
      const pair = await generated();

      const response = await patch(pair.source, { amount: '-200.00' }).expect(200);

      expect(response.body.transfer.schedule_id).toBe(pair.scheduleId);
      expect(rowOf(pair.destination.id)?.amount).toBe(20000n);
      expect(occurrenceOf(pair.scheduleId)).toMatchObject({ state: 'generated', transferId: pair.transferId });
    });

    it('keeps the occurrence generated after delete-both', async () => {
      const pair = await generated();

      await remove(pair.source).expect(204);

      expect(rowOf(pair.destination.id)).toBeUndefined();
      expect(occurrenceOf(pair.scheduleId)).toMatchObject({ state: 'generated', transferId: null });
    });

    it('keeps the occurrence generated after unlink', async () => {
      const pair = await generated();
      const path = `${base(orgId)}/accounts/${pair.source.accountId}/transactions/${pair.source.id}/transfer.json`;

      await send(app, 'delete', path, ALICE).expect(204);

      expect((await rowIn(pair.source.accountId, pair.source.id)).transfer).toBeNull();
      expect(occurrenceOf(pair.scheduleId)).toMatchObject({ state: 'generated', transferId: null });
    });

    it('applies the statement locks of a manual pair', async () => {
      const ticked = await generated({ source: 'ticked', destination: 'ticked' });
      const cleared = await generated({ destination: 'cleared' });

      await patch(ticked.source, { date: '2026-02-05' }).expect(200);
      const refused = await remove(cleared.source).expect(409);

      expect(rowOf(ticked.destination.id)?.reconciliationId).toBe(ticked.destination.statement);
      expect(refused.body.error.code).toBe('TRANSFER_COUNTERPART_CLEARED');
      expect(occurrenceOf(cleared.scheduleId)).toMatchObject({ state: 'generated', transferId: cleared.transferId });
    });

    it('drops the marker once the schedule is deleted', async () => {
      const pair = await generated();

      await send(app, 'delete', schedulePath(orgId, `/${pair.scheduleId}`), ALICE).expect(204);

      expect((await rowIn(pair.source.accountId, pair.source.id)).transfer).toMatchObject({ id: pair.transferId, schedule_id: null });
    });
  });
});
