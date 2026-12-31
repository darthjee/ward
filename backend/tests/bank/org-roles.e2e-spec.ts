import type { INestApplication } from '@nestjs/common';
import { hasMinRole, OrgRole } from '../../src/core/owner/org-role.js';
import type { Body } from '../support/bank/bank-e2e.js';
import { ALICE, ALICE_ORG, base, BOB, buildBankTestApp, send, withoutTimestamp } from '../support/bank/build-bank-test-app.js';
import type { InMemoryBankRepos } from '../support/bank/in-memory/in-memory-bank-repos.js';
import { orgRoleRoutes, ROLES } from '../support/bank/org-roles.fixtures.js';
import { ORG_MEMBERS, seedOrgRoles, UNIFORM_403, UNIFORM_404 } from '../support/bank/owner-matrix.js';

jest.mock('../../src/bank/transactions/ledger.query.js', () => jest.requireActual('../support/bank/in-memory/in-memory-ledger.query.js'));
jest.mock('../../src/bank/transactions/bill-link.query.js', () => jest.requireActual('../support/bank/in-memory/in-memory-bill-link.query.js'));
jest.mock('../../src/bank/transactions/payment-generated.query.js', () => jest.requireActual('../support/bank/in-memory/in-memory-payment-generated.query.js'));
jest.mock('../../src/bank/accounts/account-balances.query.js', () => jest.requireActual('../support/bank/in-memory/in-memory-ledger.query.js'));
jest.mock('../../src/bank/reconciliations/reconciliation.query.js', () => jest.requireActual('../support/bank/in-memory/in-memory-reconciliation.query.js'));
jest.mock('../../src/bank/provider-bills/provider-bills-summary.query.js', () => jest.requireActual('../support/bank/in-memory/in-memory-provider-bills-summary.query.js'));
jest.mock('../../src/bank/accountant/accountant-charges.query.js', () => jest.requireActual('../support/bank/in-memory/in-memory-accountant-charges.query.js'));
jest.mock('../../src/bank/transfers/transfer-counterpart.query.js', () => jest.requireActual('../support/bank/in-memory/in-memory-transfer-counterpart.query.js'));

// The per-role matrix of #143: every owner-scoped bank write route, under `/orgs/:orgId/bank/...`,
// against an `owner`, an `admin`, a `user` and a non-member. A role at or above the route's
// `@MinOrgRole` gets 2xx, a lower role the uniform 403, and a non-member the uniform 404. Fixtures
// are created by Alice (the organization's original owner) before each request.

describe('organization roles on bank writes (e2e)', () => {
  let app: INestApplication;
  let repos: InMemoryBankRepos;

  const { ROUTES, expectOk, regular, debt, occurrencePath } = orgRoleRoutes(() => app);

  beforeAll(async () => {
    let seedMembership: Parameters<typeof seedOrgRoles>[0];
    ({ app, repos, seedMembership } = await buildBankTestApp());
    seedOrgRoles(seedMembership);
  }, 30_000);

  afterAll(async () => {
    await app.close();
  });

  it('covers every owner-scoped bank write route', () => {
    expect(ROUTES).toHaveLength(33);
  });

  describe.each(ROUTES)('$label (min $minRole)', ({ method, minRole, setup }) => {
    it.each(ROLES)('as %s', async (role) => {
      const { path, body } = await setup(ALICE_ORG);
      const response = await send(app, method, path, ORG_MEMBERS[role], body);

      if (hasMinRole(role, minRole)) {
        expect(response.status).toBeGreaterThanOrEqual(200);
        expect(response.status).toBeLessThan(300);
      } else {
        expect(response.status).toBe(403);
        expect(withoutTimestamp(response)).toEqual(UNIFORM_403);
      }
    });

    it('as a non-member answers the uniform 404', async () => {
      const { path, body } = await setup(ALICE_ORG);
      const response = await send(app, method, path, BOB, body).expect(404);

      expect(withoutTimestamp(response)).toEqual(UNIFORM_404);
    });

    if (minRole === OrgRole.ADMIN) {
      it('is unaffected in the personal context', async () => {
        const { path, body } = await setup(null);
        const response = await send(app, method, path, ALICE, body);

        expect(response.status).toBeGreaterThanOrEqual(200);
        expect(response.status).toBeLessThan(300);
      });
    }
  });

  describe('the 403', () => {
    it('leaves the data untouched (a user cannot delete an account)', async () => {
      const id = await regular(ALICE_ORG);

      await send(app, 'delete', `${base(ALICE_ORG)}/accounts/${id}.json`, ORG_MEMBERS.user).expect(403);
      expect(repos.accounts.rows.some((row) => row.id === id)).toBe(true);
      await send(app, 'get', `${base(ALICE_ORG)}/accounts/${id}.json`, ORG_MEMBERS.user).expect(200);
    });

    it('names neither the resource nor the required role', async () => {
      const id = await regular(ALICE_ORG);
      const response = await send(app, 'post', `${base(ALICE_ORG)}/accounts/${id}/archive.json`, ORG_MEMBERS.user).expect(403);

      expect(JSON.stringify(response.body)).not.toMatch(/admin|account|archive/i);
    });
  });

  describe('a payment-generated transaction', () => {
    const paidTransaction = async (): Promise<{ accountId: number; transactionId: number }> => {
      const checking = await regular(ALICE_ORG);
      await expectOk('post', occurrencePath(ALICE_ORG, await debt(ALICE_ORG)), {
        status: 'paid', paid_on: '2026-01-12', amount: '490.00', paying_account_id: checking,
      });
      const payment = repos.billPayments.rows[repos.billPayments.rows.length - 1];

      return { accountId: checking, transactionId: payment.withdrawalTransactionId as number };
    };
    const edit = async (role: OrgRole) => {
      const { accountId, transactionId } = await paidTransaction();

      return send(app, 'patch', `${base(ALICE_ORG)}/accounts/${accountId}/transactions/${transactionId}.json`, ORG_MEMBERS[role], {
        description: 'Edited',
      });
    };

    it('flags the transaction as payment_generated in the ledger, and no other row', async () => {
      const { accountId, transactionId } = await paidTransaction();
      await expectOk('post', `${base(ALICE_ORG)}/accounts/${accountId}/transactions.json`, {
        date: '2026-01-13', amount: '-10.00', description: 'Plain',
      });

      const response = await send(app, 'get', `${base(ALICE_ORG)}/accounts/${accountId}/transactions.json`, ORG_MEMBERS.user).expect(200);
      const flags = Object.fromEntries((response.body.transactions as Body[]).map((row) => [row.id, row.payment_generated]));

      expect(flags[transactionId]).toBe(true);
      expect(Object.values(flags).filter((flag) => flag === true)).toHaveLength(1);
      expect(Object.values(flags)).toHaveLength(2);
    });

    it('answers the uniform 403 to a user', async () => {
      const response = await edit(OrgRole.USER);

      expect(response.status).toBe(403);
      expect(withoutTimestamp(response)).toEqual(UNIFORM_403);
    });

    it.each([OrgRole.ADMIN, OrgRole.OWNER])('may be edited by an %s, answering payment_generated: true', async (role) => {
      const response = await edit(role);

      expect(response.status).toBe(200);
      expect(response.body.description).toBe('Edited');
      expect(response.body.payment_generated).toBe(true);
    });

    it('ignores a bill payment of another owner context referencing the same id', async () => {
      const accountId = await regular(ALICE_ORG);
      const created = await expectOk('post', `${base(ALICE_ORG)}/accounts/${accountId}/transactions.json`, {
        date: '2026-01-12', amount: '-10.00', description: 'Plain',
      });
      const foreignSource = await regular(null);
      await repos.billPayments.save(repos.billPayments.create({
        sourceAccountId: foreignSource, dueDate: '2026-01-10', status: 'paid', paymentTransactionId: created.id as number,
      }));

      const response = await send(app, 'patch', `${base(ALICE_ORG)}/accounts/${accountId}/transactions/${String(created.id)}.json`, ORG_MEMBERS.user, {
        description: 'Edited',
      });

      expect(response.status).toBe(200);
      expect(response.body.description).toBe('Edited');
      expect(response.body.payment_generated).toBe(false);
    });
  });

  describe('the 404 comes before the role check', () => {
    it.each(['0' + String(ALICE_ORG), 'abc', '-1'])('for the malformed :orgId %p', async (orgId) => {
      const response = await send(app, 'post', `/orgs/${orgId}/bank/accounts.json`, ORG_MEMBERS.user, { name: 'X' }).expect(404);

      expect(withoutTimestamp(response)).toEqual(UNIFORM_404);
    });

    it('for a non-member on an admin route', async () => {
      const response = await send(app, 'post', `${base(ALICE_ORG)}/accounts.json`, BOB, { name: 'X' }).expect(404);

      expect(withoutTimestamp(response)).toEqual(UNIFORM_404);
    });
  });

  describe('reads stay open to every member', () => {
    it.each(ROLES)('as %s', async (role) => {
      await send(app, 'get', `${base(ALICE_ORG)}/accounts.json`, ORG_MEMBERS[role]).expect(200);
    });
  });
});
