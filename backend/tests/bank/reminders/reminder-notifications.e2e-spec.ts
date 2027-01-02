import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { ReminderNotification } from '../../../src/bank/entities/reminder-notification.entity.js';
import {
  ADMIN,
  ALICE,
  ALICE_ORG,
  base,
  BOB,
  buildBankTestApp,
  NOT_FOUND_BODY,
  send,
  withoutTimestamp,
} from '../../support/bank/build-bank-test-app.js';
import type { InMemoryBankRepos } from '../../support/bank/in-memory/in-memory-bank-repos.js';

describe('bank reminder notification routes (e2e)', () => {
  let app: INestApplication;
  let repos: InMemoryBankRepos;
  let seeded: number;

  beforeEach(async () => {
    ({ app, repos } = await buildBankTestApp());
    seeded = 0;
  }, 30_000);

  afterEach(async () => {
    await app.close();
  });

  const listPath = (orgId: number | null = null): string => `${base(orgId)}/reminder-notifications.json`;
  const itemPath = (id: number | string, orgId: number | null = null): string => `${base(orgId)}/reminder-notifications/${id}.json`;

  // `createdAt` is set on the stored row, as the fake `save` stamps it.
  async function seed(fields: Partial<ReminderNotification> = {}, createdAt?: string): Promise<number> {
    seeded += 1;
    const saved = await repos.reminderNotifications.save(repos.reminderNotifications.create({
      userId: Number(ALICE),
      kind: 'provider_bill',
      sourceAccountId: 1,
      sourceBillId: seeded,
      nominalDate: '2027-01-10',
      billName: 'Internet',
      accountName: 'Acme',
      amount: '99.9000',
      currency: 'BRL',
      readAt: null,
      ...fields,
    }));
    const row = repos.reminderNotifications.rows.find((candidate) => candidate.id === saved.id)!;
    row.createdAt = new Date(createdAt ?? Date.UTC(2027, 0, 1, 0, 0, seeded));

    return saved.id;
  }

  const stored = (id: number): ReminderNotification => ({ ...repos.reminderNotifications.rows.find((row) => row.id === id)! });

  const idsOf = (response: request.Response): number[] =>
    (response.body as { notifications: { id: number }[] }).notifications.map(({ id }) => id);

  describe('list', () => {
    it('answers an empty inbox with one page, user-scoped', async () => {
      const response = await send(app, 'get', listPath(), ALICE).expect(200);

      expect(response.body).toEqual({
        notifications: [],
        pagination: { page: 1, per_page: 50, total_pages: 1, total_count: 0 },
      });
      expect(response.headers['x-cache-allow']).toBe('true');
      expect(response.headers['cache-control']).toBe('private, no-store');
    });

    it('pages 50 items at a time, keeping a page past the end', async () => {
      for (let index = 0; index < 51; index += 1) {
        await seed();
      }

      const first = await send(app, 'get', listPath(), ALICE).expect(200);
      const second = await send(app, 'get', `${listPath()}?page=2`, ALICE).expect(200);
      const past = await send(app, 'get', `${listPath()}?page=9`, ALICE).expect(200);

      expect(idsOf(first)).toHaveLength(50);
      expect(first.body.pagination).toEqual({ page: 1, per_page: 50, total_pages: 2, total_count: 51 });
      expect(idsOf(second)).toEqual([1]);
      expect(past.body).toEqual({ notifications: [], pagination: { page: 9, per_page: 50, total_pages: 2, total_count: 51 } });
    });

    it('orders by creation then id, newest first, read and unread together', async () => {
      const newest = await seed({}, '2027-01-03T00:00:00Z');
      const tiedLow = await seed({ readAt: new Date() }, '2027-01-02T00:00:00Z');
      const tiedHigh = await seed({}, '2027-01-02T00:00:00Z');
      const oldest = await seed({}, '2027-01-01T00:00:00Z');

      const response = await send(app, 'get', listPath(), ALICE).expect(200);

      expect(idsOf(response)).toEqual([newest, tiedHigh, tiedLow, oldest]);
    });

    it('answers only the listed fields', async () => {
      const id = await seed({ readAt: new Date() });

      const response = await send(app, 'get', listPath(), ALICE).expect(200);

      expect(response.body.notifications).toStrictEqual([{
        id,
        bill_name: 'Internet',
        account_name: 'Acme',
        nominal_date: '2027-01-10',
        amount: '99.90',
        currency: 'BRL',
        read: true,
      }]);
    });

    it.each([
      ['99.9000', 'BRL', '99.90'],
      ['100.0000', 'BRL', '100.00'],
      ['0.0000', 'BRL', '0.00'],
      ['1500.0000', 'JPY', '1500'],
      ['1.2350', 'BHD', '1.235'],
      [null, 'BRL', null],
    ])('formats the amount %s in %s', async (amount, currency, expected) => {
      await seed({ amount, currency });

      const response = await send(app, 'get', listPath(), ALICE).expect(200);

      expect(response.body.notifications[0].amount).toBe(expected);
    });

    it.each(['page=0', 'page=-1', 'page=abc', 'page=1.5', 'page=1&page=2', 'page=99999999999999999999', 'user_id=8'])('rejects %s', async (query) => {
      const response = await send(app, 'get', `${listPath()}?${query}`, ALICE).expect(400);

      expect(response.body.error.code).toBe('VALIDATION_FAILED');
    });

    it('lists only the caller\'s items', async () => {
      const own = await seed();
      await seed({ userId: Number(BOB) });

      const response = await send(app, 'get', listPath(), ALICE).expect(200);

      expect(idsOf(response)).toEqual([own]);
      expect(response.body.pagination.total_count).toBe(1);
    });

    it('is readable with no preference row and with the in-app channel off', async () => {
      const id = await seed();

      const withoutRow = await send(app, 'get', listPath(), ALICE).expect(200);
      await send(app, 'patch', `${base(null)}/reminders.json`, ALICE, { in_app_enabled: false }).expect(200);
      const disabled = await send(app, 'get', listPath(), ALICE).expect(200);

      expect(idsOf(withoutRow)).toEqual([id]);
      expect(idsOf(disabled)).toEqual([id]);
    });

    it.each([
      ['a member', ALICE, false],
      ['a non-member', BOB, false],
      ['an admin', ADMIN, true],
    ])('answers the uniform 404 to %s under an organization', async (_label, user, admin) => {
      const response = await send(app, 'get', `${listPath(ALICE_ORG)}?page=abc`, user, undefined, admin).expect(404);

      expect(response.body).toEqual(NOT_FOUND_BODY);
    });
  });

  describe('mark read', () => {
    it('marks the item read once, changing only read_at', async () => {
      const id = await seed();
      const before = stored(id);

      const first = await send(app, 'patch', itemPath(id), ALICE, { read: true }).expect(200);
      const marked = stored(id);
      const second = await send(app, 'patch', itemPath(id), ALICE, { read: true }).expect(200);
      const list = await send(app, 'get', listPath(), ALICE).expect(200);

      expect(first.body).toStrictEqual(list.body.notifications[0]);
      expect(second.body).toStrictEqual(first.body);
      expect(first.body.read).toBe(true);
      expect(marked.readAt).toBeInstanceOf(Date);
      expect(stored(id).readAt).toBe(marked.readAt);
      // `updatedAt` is an artifact of the fake repository; the entity has no such column.
      expect({ ...stored(id), readAt: null, updatedAt: undefined }).toEqual({ ...before, updatedAt: undefined });
    });

    it('is never cached and invalidates the owner subtree', async () => {
      const id = await seed();

      const response = await send(app, 'patch', itemPath(id), ALICE, { read: true }).expect(200);

      expect(response.headers['x-skip-cache']).toBe('true');
      expect(response.headers['x-cache-invalidate']).toBe('/bank');
    });

    it('answers the same 404 to missing, malformed and foreign ids', async () => {
      const foreign = await seed({ userId: Number(BOB) });
      const before = stored(foreign);

      const responses: request.Response[] = [];
      for (const id of [foreign, 999, 'abc', '007', '-1']) {
        responses.push(await send(app, 'patch', itemPath(id), ALICE, { read: true }).expect(404));
      }

      for (const response of responses) {
        expect(response.body).toEqual(NOT_FOUND_BODY);
        expect(withoutTimestamp(response)).toEqual(withoutTimestamp(responses[0]!));
        expect(response.headers['x-cache-invalidate']).toBeUndefined();
      }
      expect(stored(foreign)).toEqual(before);
    });

    it.each([
      ['an empty body', {}],
      ['read false', { read: false }],
      ['a string read', { read: 'true' }],
      ['a numeric read', { read: 1 }],
      ['a null read', { read: null }],
      ['an extra field', { read: true, user_id: 8 }],
      ['an array', []],
      ['no body', undefined],
    ])('rejects %s, whatever the id', async (_label, body) => {
      const id = await seed();

      for (const target of [id, 'abc']) {
        const response = await send(app, 'patch', itemPath(target), ALICE, body).expect(400);

        expect(response.body.error.code).toBe('VALIDATION_FAILED');
      }
      expect(stored(id).readAt).toBeNull();
    });

    it.each([{ read: true }, {}])('answers 404 under an organization with body %j', async (body) => {
      const id = await seed();

      const response = await send(app, 'patch', itemPath(id, ALICE_ORG), ALICE, body).expect(404);

      expect(response.body).toEqual(NOT_FOUND_BODY);
      expect(stored(id).readAt).toBeNull();
    });

    it('refuses a cross-site write', async () => {
      const id = await seed();

      await send(app, 'patch', itemPath(id), ALICE, { read: true }).set('Sec-Fetch-Site', 'cross-site').expect(403);

      expect(stored(id).readAt).toBeNull();
    });
  });

  it('has no route to create or delete items', async () => {
    const id = await seed();

    await send(app, 'post', listPath(), ALICE, { read: true }).expect(404);
    await send(app, 'delete', itemPath(id), ALICE).expect(404);

    expect(repos.reminderNotifications.rows).toHaveLength(1);
  });
});
