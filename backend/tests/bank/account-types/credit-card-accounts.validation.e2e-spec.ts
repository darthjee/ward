import type { INestApplication } from '@nestjs/common';
import { OrgRole } from '../../../src/core/owner/org-role.js';
import { describeRequestLogging } from '../../support/bank/account-types/account-type-e2e.js';
import { itAcceptsNestedBodies, itRejectsNestedBodies } from '../../support/bank/account-types/account-type-validation.js';
import { creditCardSpec, FULL_CARD } from '../../support/bank/account-types/credit-card-accounts.fixtures.js';
import { ACCOUNT_NOT_FOUND, CONTEXTS, CURRENCY_MISMATCH, uniqueName } from '../../support/bank/bank-e2e.js';
import {
  ALICE,
  ALICE_ORG,
  base,
  BOB,
  BOB_ORG,
  buildBankTestApp,
  createAccount,
  send,
  withoutTimestamp,
} from '../../support/bank/build-bank-test-app.js';
import type { InMemoryBankRepos } from '../../support/bank/in-memory/in-memory-bank-repos.js';
import { ORG_MEMBERS, seedOrgRoles, UNIFORM_403 } from '../../support/bank/owner-matrix.js';

jest.mock('../../../src/bank/transactions/ledger.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-ledger.query.js'));
jest.mock('../../../src/bank/accounts/account-balances.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-ledger.query.js'));
jest.mock('../../../src/bank/provider-bills/provider-bills-summary.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-provider-bills-summary.query.js'));
jest.mock('../../../src/bank/transfers/transfer-counterpart.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-transfer-counterpart.query.js'));

// Credit card accounts: the validation of the nested `credit_card` object, the opening balance, the
// default paying account and organization roles; and the request / response logging guard.

describe('credit card accounts (e2e)', () => {
  let app: INestApplication;
  let repos: InMemoryBankRepos;

  const spec = creditCardSpec(() => app, () => repos);
  const { create: createCard, accountPath, patch, detailsOf } = spec;

  beforeAll(async () => {
    let seedMembership: Parameters<typeof seedOrgRoles>[0];
    ({ app, repos, seedMembership } = await buildBankTestApp());
    seedOrgRoles(seedMembership);
  }, 30_000);

  afterAll(async () => {
    await app.close();
  });

  describe.each(CONTEXTS)('in the %s context', (_context, orgId) => {
    const prefix = base(orgId);
    const post = (body: object) => send(app, 'post', `${prefix}/accounts.json`, ALICE, { name: uniqueName('Card'), ...body });

    describe('validation', () => {
      itRejectsNestedBodies(spec, orgId, {
        cases: [
          ['closing_day without due_day', { closing_day: 10 }],
          ['due_day without closing_day', { due_day: 10 }],
          ['closing_day 0', { closing_day: 0, due_day: 1 }],
          ['closing_day 32', { closing_day: 32, due_day: 1 }],
          ['due_day 0', { closing_day: 1, due_day: 0 }],
          ['due_day 32', { closing_day: 1, due_day: 32 }],
          ['an impossible bills_from', { bills_from: '2026-02-30' }],
          ['a null show_in_calendar', { show_in_calendar: null }],
          ['an unknown field inside credit_card', { cvv: '123' }],
        ],
        assertPristine: (id) => expect(detailsOf(id)).toMatchObject({ closingDay: null, dueDay: null, billsFrom: null }),
      });

      itAcceptsNestedBodies(spec, orgId, {
        cases: [
          ['both days 1', { closing_day: 1, due_day: 1 }, { closing_day: 1, due_day: 1 }],
          ['both days 31', { closing_day: 31, due_day: 31 }, { closing_day: 31, due_day: 31 }],
          ['a null bills_from when enabling', { closing_day: 1, due_day: 2, bills_from: null }, { bills_from: null }],
          ['a cleared day pair', { closing_day: null, due_day: null }, { closing_day: null, due_day: null }],
        ],
      });

      it('rejects a null credit_card object', async () => {
        await post({ type: 'credit_card', credit_card: null }).expect(400);
      });

      it('rejects a credit_card object on other account types, on create and PATCH', async () => {
        for (const type of ['regular', 'debt', 'investment', 'provider_expense']) {
          await post({ type, credit_card: {} }).expect(400);
          const other = await createAccount(app, ALICE, orgId, { type });
          await patch(orgId, other.id, { credit_card: {} }).expect(400);
        }
      });

      it.each(['debt', 'investment', 'provider_expense'])('rejects a %s object on a card, on create and PATCH', async (key) => {
        await post({ type: 'credit_card', [key]: {} }).expect(400);
        const card = await createCard(orgId);
        await patch(orgId, card.id, { [key]: {} }).expect(400);
      });
    });

    describe('opening balance', () => {
      it.each(['0', '0.00'])('accepts %p on create and PATCH', async (opening) => {
        const created = await createCard(orgId, { opening_balance: opening });

        await patch(orgId, created.id, { opening_balance: opening }).expect(200);
      });

      it.each(['0.01', '-100.00'])('rejects %p with a 400 on create and PATCH', async (opening) => {
        const before = repos.accounts.rows.length;
        const response = await post({ type: 'credit_card', opening_balance: opening }).expect(400);
        expect(response.body.error.message).toContain('opening_balance must be 0 on credit_card accounts');
        expect(repos.accounts.rows.length).toBe(before);

        const created = await createCard(orgId);
        await patch(orgId, created.id, { opening_balance: opening }).expect(400);
        const detail = await send(app, 'get', accountPath(orgId, created.id), ALICE).expect(200);
        expect(detail.body.opening_balance).toBe('0.00');
      });
    });

    describe('paying account', () => {
      const withPayer = (payingAccountId: number) => ({ credit_card: { paying_account_id: payingAccountId } });

      it('answers one generic 422 ACCOUNT_NOT_FOUND for every unusable paying account', async () => {
        const otherContext = await createAccount(app, ALICE, orgId === null ? ALICE_ORG : null);
        const bobs = await createAccount(app, BOB, null);
        const bobsOrg = await createAccount(app, BOB, BOB_ORG);
        const debt = await createAccount(app, ALICE, orgId, { type: 'debt' });
        const archived = await createAccount(app, ALICE, orgId);
        await send(app, 'post', `${prefix}/accounts/${archived.id}/archive.json`, ALICE).expect(200);
        const card = await createCard(orgId);

        for (const id of [999999, otherContext.id, bobs.id, bobsOrg.id, debt.id, archived.id, card.id]) {
          const created = await post({ type: 'credit_card', ...withPayer(id) }).expect(422);
          const patched = await patch(orgId, card.id, withPayer(id)).expect(422);
          [created, patched].forEach((response) => expect(withoutTimestamp(response)).toEqual(ACCOUNT_NOT_FOUND));
        }
        expect(detailsOf(card.id)?.payingAccountId).toBeNull();
      });

      it('answers 422 CURRENCY_MISMATCH for another currency', async () => {
        const yen = await createAccount(app, ALICE, orgId, { currency: 'JPY' });

        const response = await post({ type: 'credit_card', ...withPayer(yen.id) }).expect(422);

        expect(withoutTimestamp(response)).toEqual(CURRENCY_MISMATCH);
      });

      it('re-checks the stored paying account on a currency change', async () => {
        const paying = await createAccount(app, ALICE, orgId);
        const card = await createCard(orgId, withPayer(paying.id));

        const response = await patch(orgId, card.id, { currency: 'JPY' }).expect(422);
        expect(withoutTimestamp(response)).toEqual(CURRENCY_MISMATCH);

        const changed = await patch(orgId, card.id, { currency: 'JPY', credit_card: { paying_account_id: null } }).expect(200);
        expect(changed.body).toMatchObject({ currency: 'JPY', credit_card: { paying_account: null } });
      });

      it('clears the paying account when it is deleted', async () => {
        const paying = await createAccount(app, ALICE, orgId);
        const card = await createCard(orgId, withPayer(paying.id));

        await send(app, 'delete', accountPath(orgId, paying.id), ALICE).expect(204);

        expect(detailsOf(card.id)?.payingAccountId).toBeNull();
      });
    });
  });

  describe('organization roles', () => {
    it.each([OrgRole.OWNER, OrgRole.ADMIN, OrgRole.USER])('lets %s read, and write only from admin up', async (role) => {
      const card = await createCard(ALICE_ORG, { credit_card: FULL_CARD });
      const user = ORG_MEMBERS[role];
      const path = accountPath(ALICE_ORG, card.id);
      // Built one at a time: each supertest request binds the server when it is created.
      const writes = [
        () => send(app, 'post', `${base(ALICE_ORG)}/accounts.json`, user, { type: 'credit_card', name: uniqueName('Role') }),
        () => send(app, 'patch', path, user, { credit_card: { due_day: 9 } }),
      ];

      await send(app, 'get', path, user).expect(200);
      for (const write of writes) {
        const response = await write();
        if (role === OrgRole.USER) {
          expect(response.status).toBe(403);
          expect(withoutTimestamp(response)).toEqual(UNIFORM_403);
        } else {
          expect(response.status).toBeLessThan(300);
        }
      }
    });
  });
});

describeRequestLogging({
  title: 'credit card accounts request / response logging (e2e)',
  exercise: async (app) => {
    const created = await createAccount(app, ALICE, null, {
      type: 'credit_card',
      name: 'Secret issuer card',
      account_number: '**** 9876',
      notes: 'secret-note-marker',
      credit_card: { closing_day: 25, due_day: 5, bills_from: '2031-07-19' },
    });
    await send(app, 'patch', `/bank/accounts/${created.id}.json`, ALICE, { credit_card: { due_day: 6 } }).expect(200);
    await send(app, 'get', `/bank/accounts/${created.id}.json`, ALICE).expect(200);
    await send(app, 'patch', `/bank/accounts/${created.id}.json`, ALICE, { opening_balance: '4321.98' }).expect(400);
  },
  secrets: ['Secret issuer card', '**** 9876', 'secret-note-marker', '2031-07-19', '4321.98'],
});
