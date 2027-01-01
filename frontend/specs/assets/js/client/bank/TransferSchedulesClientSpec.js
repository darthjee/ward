import TransferSchedulesClient, {
  TRANSFER_SCHEDULE_FIELDS, TRANSFER_SCHEDULE_UPDATE_FIELDS,
} from '../../../../../assets/js/client/bank/TransferSchedulesClient.js';
import { fetchSequence } from '../../../../support/fetchSequence.js';

const CONTEXTS = [
  ['Personal', { kind: 'personal' }, ''],
  ['an organization', { kind: 'organization', orgId: 5 }, '/orgs/5'],
];

const BODY = {
  source_account_id: 3,
  destination_account_id: 4,
  amount: '12.50',
  description: null,
  notes: null,
  frequency: 'yearly',
  due_day: 5,
  due_month: 2,
  starts_on: '2026-03-10',
  ends_on: null,
};

describe('TransferSchedulesClient', () => {
  let originalFetch;

  beforeEach(() => {
    originalFetch = globalThis.fetch;
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  function stub(json = {}, status = 200) {
    globalThis.fetch = fetchSequence([{ ok: true, status, json }]);
  }

  function lastCall() {
    const [path, options] = globalThis.fetch.calls.mostRecent().args;

    return { path, method: options.method, body: 'body' in options ? JSON.parse(options.body) : undefined };
  }

  CONTEXTS.forEach(([label, context, prefix]) => {
    describe(`in ${label}`, () => {
      const base = `${prefix}/bank/transfer-schedules`;

      it('lists a page of schedules', async () => {
        stub({ transfer_schedules: [] });
        await TransferSchedulesClient.listSchedules(context, 2);

        expect(lastCall()).toEqual({ path: `${base}.json?page=2`, method: 'GET', body: undefined });
      });

      it('fetches one schedule', async () => {
        stub({ transfer_schedule: { id: 7 } });

        expect(await TransferSchedulesClient.getSchedule(context, 7)).toEqual({ transfer_schedule: { id: 7 } });
        expect(lastCall()).toEqual({ path: `${base}/7.json`, method: 'GET', body: undefined });
      });

      it('creates a schedule, keeping nulls', async () => {
        stub({}, 201);
        await TransferSchedulesClient.createSchedule(context, BODY);

        expect(lastCall()).toEqual({ path: `${base}.json`, method: 'POST', body: BODY });
      });

      it('updates a schedule', async () => {
        stub();
        await TransferSchedulesClient.updateSchedule(context, 7, { ends_on: null });

        expect(lastCall()).toEqual({ path: `${base}/7.json`, method: 'PATCH', body: { ends_on: null } });
      });

      it('deletes a schedule', async () => {
        stub(undefined, 204);
        await TransferSchedulesClient.deleteSchedule(context, 7);

        expect(lastCall()).toEqual(jasmine.objectContaining({ path: `${base}/7.json`, method: 'DELETE' }));
      });

      [['pauseSchedule', 'pause'], ['resumeSchedule', 'resume'], ['stopSchedule', 'stop']].forEach(([method, action]) => {
        it(`posts ${action}`, async () => {
          stub();
          await TransferSchedulesClient[method](context, 7);

          expect(lastCall()).toEqual({ path: `${base}/7/${action}.json`, method: 'POST', body: {} });
        });
      });

      it('lists a page of occurrences', async () => {
        stub({ occurrences: [] });
        await TransferSchedulesClient.listOccurrences(context, 7, 3);

        expect(lastCall().path).toEqual(`${base}/7/occurrences.json?page=3`);
      });

      it('skips an occurrence', async () => {
        stub();
        await TransferSchedulesClient.skipOccurrence(context, 7, '2026-03-05');

        expect(lastCall()).toEqual({ path: `${base}/7/occurrences/2026-03-05/skip.json`, method: 'POST', body: {} });
      });

      it('unskips an occurrence', async () => {
        stub(undefined, 204);
        await TransferSchedulesClient.unskipOccurrence(context, 7, '2026-03-05');

        expect(lastCall()).toEqual(jasmine.objectContaining({
          path: `${base}/7/occurrences/2026-03-05/skip.json`, method: 'DELETE',
        }));
      });
    });
  });

  it('defaults both lists to the first page', async () => {
    stub();
    await TransferSchedulesClient.listSchedules({ kind: 'personal' });

    expect(lastCall().path).toEqual('/bank/transfer-schedules.json?page=1');

    stub();
    await TransferSchedulesClient.listOccurrences({ kind: 'personal' }, 7);

    expect(lastCall().path).toEqual('/bank/transfer-schedules/7/occurrences.json?page=1');
  });

  it('whitelists the create body, never sending owner or unknown fields', async () => {
    stub({}, 201);
    await TransferSchedulesClient.createSchedule({ kind: 'personal' }, {
      ...BODY, user_id: 1, organization_id: 2, status: 'paused',
    });

    expect(lastCall().body).toEqual(BODY);
  });

  it('never sends frequency or undefined fields on update', async () => {
    stub();
    await TransferSchedulesClient.updateSchedule({ kind: 'personal' }, 7, {
      frequency: 'monthly', amount: '3.00', notes: undefined,
    });

    expect(lastCall().body).toEqual({ amount: '3.00' });
  });

  it('exposes the fields', () => {
    expect(TRANSFER_SCHEDULE_FIELDS).toEqual([...TRANSFER_SCHEDULE_UPDATE_FIELDS, 'frequency']);
  });
});
