import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { ADMIN, ALICE, ALICE_ORG, base, BOB, buildBankTestApp, NOT_FOUND_BODY, send } from '../../support/bank/build-bank-test-app.js';
import type { InMemoryBankRepos } from '../../support/bank/in-memory/in-memory-bank-repos.js';

describe('bank reminder preference routes (e2e)', () => {
  let app: INestApplication;
  let repos: InMemoryBankRepos;

  beforeEach(async () => {
    ({ app, repos } = await buildBankTestApp());
  }, 30_000);

  afterEach(async () => {
    await app.close();
  });

  const path = (orgId: number | null = null): string => `${base(orgId)}/reminders.json`;
  const DEFAULTS = { enabled: false, in_app_enabled: false, lead_days: 3 };

  it('reads the defaults without creating a row', async () => {
    const response = await send(app, 'get', path(), ALICE).expect(200);

    expect(response.body).toEqual(DEFAULTS);
    expect(response.headers['x-cache-allow']).toBe('true');
    expect(response.headers['cache-control']).toBe('private, no-store');
    expect(repos.reminderPreferences.rows).toEqual([]);
  });

  it('patches partially, answering only the three fields', async () => {
    const first = await send(app, 'patch', path(), ALICE, { enabled: true }).expect(200);
    const second = await send(app, 'patch', path(), ALICE, { lead_days: 14 }).expect(200);
    const third = await send(app, 'patch', path(), ALICE, { enabled: false }).expect(200);

    expect(first.body).toEqual({ enabled: true, in_app_enabled: false, lead_days: 3 });
    expect(second.body).toEqual({ enabled: true, in_app_enabled: false, lead_days: 14 });
    expect(third.body).toEqual({ enabled: false, in_app_enabled: false, lead_days: 14 });
    expect(repos.reminderPreferences.rows).toHaveLength(1);
  });

  it('toggles the in-app channel without touching email', async () => {
    const first = await send(app, 'patch', path(), ALICE, { in_app_enabled: true }).expect(200);
    const second = await send(app, 'patch', path(), ALICE, { enabled: true }).expect(200);
    const third = await send(app, 'patch', path(), ALICE, { in_app_enabled: false }).expect(200);
    const read = await send(app, 'get', path(), ALICE).expect(200);

    expect(first.body).toEqual({ enabled: false, in_app_enabled: true, lead_days: 3 });
    expect(first.headers['x-cache-invalidate']).toBe('/bank');
    expect(second.body).toEqual({ enabled: true, in_app_enabled: true, lead_days: 3 });
    expect(third.body).toEqual({ enabled: true, in_app_enabled: false, lead_days: 3 });
    expect(read.body).toEqual(third.body);
  });

  it('never caches the write and invalidates the owner subtree', async () => {
    const response = await send(app, 'patch', path(), ALICE, { enabled: true }).expect(200);

    expect(response.headers['x-skip-cache']).toBe('true');
    expect(response.headers['x-cache-invalidate']).toBe('/bank');
  });

  it('keeps each user apart', async () => {
    await send(app, 'patch', path(), ALICE, { enabled: true, lead_days: 7 }).expect(200);

    const response = await send(app, 'get', path(), BOB).expect(200);

    expect(response.body).toEqual(DEFAULTS);
  });

  it.each([
    ['an empty body', {}],
    ['an array', []],
    ['a null enabled', { enabled: null }],
    ['a string enabled', { enabled: 'true' }],
    ['a numeric enabled', { enabled: 1 }],
    ['a null in_app_enabled', { in_app_enabled: null }],
    ['a string in_app_enabled', { in_app_enabled: 'true' }],
    ['a numeric in_app_enabled', { in_app_enabled: 1 }],
    ['a null lead_days', { lead_days: null }],
    ['a string lead_days', { lead_days: '7' }],
    ['another lead_days', { lead_days: 5 }],
    ['an unknown field', { enabled: true, user_id: 8 }],
    ['the sweep cursor', { enabled: true, last_swept_at: null }],
  ])('answers 400 VALIDATION_FAILED for %s', async (_label, body) => {
    const response = await send(app, 'patch', path(), ALICE, body).expect(400);

    expect(response.body.error.code).toBe('VALIDATION_FAILED');
    expect(repos.reminderPreferences.rows).toEqual([]);
  });

  it('answers 400 without a body', async () => {
    await request(app.getHttpServer()).patch(path()).set('x-test-user', ALICE).expect(400);
  });

  it.each([
    ['a member', ALICE],
    ['a non-member', BOB],
    ['a global admin who is not a member', ADMIN],
  ])('answers the uniform 404 to %s on the organization prefix', async (_label, user) => {
    for (const [method, body] of [['get'], ['patch', { enabled: true }], ['patch', { in_app_enabled: true }], ['patch', { bogus: 1 }]] as const) {
      const response = await send(app, method, path(ALICE_ORG), user, body, user === ADMIN).expect(404);

      expect(response.body).toEqual(NOT_FOUND_BODY);
      expect(response.headers['x-cache-invalidate']).toBeUndefined();
    }
    expect(repos.reminderPreferences.rows).toEqual([]);
  });
});
