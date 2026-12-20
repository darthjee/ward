import type { INestApplication } from '@nestjs/common';
import { describeCaching, describeUniform404 } from '../../support/bank/account-types/account-type-e2e.js';
import {
  describeArchivedAccount,
  describeDelete,
  describeList,
  describeNameUniquenessAcrossTypes,
  itRejectsATypeChange,
} from '../../support/bank/account-types/account-type-scenarios.js';
import { FULL_INVESTMENT, INVESTMENT_ROUTES, investmentSpec, NULL_INVESTMENT } from '../../support/bank/account-types/investment-accounts.fixtures.js';
import { CONTEXTS, uniqueName } from '../../support/bank/bank-e2e.js';
import { ALICE, base, buildBankTestApp, createAccount, send } from '../../support/bank/build-bank-test-app.js';
import type { InMemoryBankRepos } from '../../support/bank/in-memory/in-memory-bank-repos.js';
import { AccountBalancesQuery } from '../../support/bank/in-memory/in-memory-ledger.query.js';
import { ownerKeysIn } from '../../support/bank/owner-matrix.js';

jest.mock('../../../src/bank/transactions/ledger.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-ledger.query.js'));
jest.mock('../../../src/bank/accounts/account-balances.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-ledger.query.js'));
jest.mock('../../../src/bank/provider-bills/provider-bills-summary.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-provider-bills-summary.query.js'));
jest.mock('../../../src/bank/transfers/transfer-counterpart.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-transfer-counterpart.query.js'));

// Investment accounts (docs/agents/modules/bank/investment.md, docs/agents/backend/routes/bank.md): the
// generic account routes with `type: investment` and a nested `investment` object, in both owner
// contexts. The nested-object validation and the logging guard live in
// `investment-accounts.validation.e2e-spec.ts`.

describe('investment accounts (e2e)', () => {
  let app: INestApplication;
  let repos: InMemoryBankRepos;

  const spec = investmentSpec(() => app, () => repos);
  const { create: createInvestment, accountPath, patch, detailsOf } = spec;
  const addTransaction = (orgId: number | null, id: number, amount: string, description = 'Application') =>
    send(app, 'post', `${base(orgId)}/accounts/${id}/transactions.json`, ALICE, { date: '2026-01-02', amount, description });

  beforeAll(async () => {
    ({ app, repos } = await buildBankTestApp());
  }, 30_000);

  afterAll(async () => {
    await app.close();
  });

  describe.each(CONTEXTS)('in the %s context', (_context, orgId) => {
    const prefix = base(orgId);

    describe('create', () => {
      it('creates an investment without an investment object, with an all-null details row', async () => {
        const created = await createInvestment(orgId);

        expect(created).toMatchObject({ type: 'investment', opening_balance: '0.00', balance: '0.00', investment: NULL_INVESTMENT });
        expect(detailsOf(created.id)).toMatchObject({
          kind: null,
          yieldRate: null,
          yieldPeriod: null,
          maturityDate: null,
          liquidityDays: null,
        });
      });

      it('creates an investment with a full investment object', async () => {
        const created = await createInvestment(orgId, { investment: FULL_INVESTMENT, bank_name: 'XP', notes: '110% CDI' });

        expect(created.investment).toEqual(FULL_INVESTMENT);
        expect(created).toMatchObject({ bank_name: 'XP', notes: '110% CDI' });
        expect(detailsOf(created.id)).toMatchObject({ kind: 'fixed_income', yieldRate: '1.1', liquidityDays: 30 });
      });

      it('still applies the common-field validation', async () => {
        await send(app, 'post', `${prefix}/accounts.json`, ALICE, { type: 'investment' }).expect(400);
        await send(app, 'post', `${prefix}/accounts.json`, ALICE, { type: 'investment', name: 'x', user_id: 1 }).expect(400);
        await send(app, 'post', `${prefix}/accounts.json`, ALICE, { type: 'investment', name: 'x', currency: 'XYZ' }).expect(400);
      });
    });

    describe('opening balance', () => {
      it.each(['0', '0.00'])('accepts %p on create and PATCH', async (opening) => {
        const created = await createInvestment(orgId, { opening_balance: opening });
        expect(created.opening_balance).toBe('0.00');

        await patch(orgId, created.id, { opening_balance: opening }).expect(200);
      });

      it.each(['0.01', '-100.00', '1000.00'])('rejects %p with a 400 on create and PATCH', async (opening) => {
        const before = repos.accounts.rows.length;
        const createRes = await send(app, 'post', `${prefix}/accounts.json`, ALICE, {
          type: 'investment',
          name: uniqueName('Bad'),
          opening_balance: opening,
        }).expect(400);
        expect(createRes.body.error.message).toContain('opening_balance must be 0 on investment accounts');
        expect(repos.accounts.rows.length).toBe(before);

        const created = await createInvestment(orgId);
        await patch(orgId, created.id, { opening_balance: opening }).expect(400);

        const detail = await send(app, 'get', accountPath(orgId, created.id), ALICE).expect(200);
        expect(detail.body.opening_balance).toBe('0.00');
      });

      it('keeps the opening balance 0 across a currency change', async () => {
        const created = await createInvestment(orgId);

        const changed = await patch(orgId, created.id, { currency: 'JPY' }).expect(200);

        expect(changed.body).toMatchObject({ currency: 'JPY', opening_balance: '0' });
      });

      it('leaves the opening balance of regular and debt accounts unrestricted', async () => {
        await createAccount(app, ALICE, orgId, { opening_balance: '10.00' });
        await createAccount(app, ALICE, orgId, { type: 'debt', opening_balance: '-10.00' });
      });
    });

    describe('responses', () => {
      it('carries the investment object on list rows, detail, create, PATCH, archive and unarchive', async () => {
        const created = await createInvestment(orgId, { investment: FULL_INVESTMENT });
        const responses = [
          await send(app, 'get', accountPath(orgId, created.id), ALICE).expect(200),
          await patch(orgId, created.id, { notes: 'n' }).expect(200),
          await send(app, 'post', `${prefix}/accounts/${created.id}/archive.json`, ALICE).expect(200),
          await send(app, 'post', `${prefix}/accounts/${created.id}/unarchive.json`, ALICE).expect(200),
        ];
        const list = await send(app, 'get', `${prefix}/accounts.json?type=investment`, ALICE).expect(200);

        expect(created.investment).toEqual(FULL_INVESTMENT);
        responses.forEach((response) => expect(response.body.investment).toEqual(FULL_INVESTMENT));
        expect(list.body.find((row: { id: number }) => row.id === created.id).investment).toEqual(FULL_INVESTMENT);
        expect(ownerKeysIn([created, list.body, ...responses.map((response) => response.body)])).toEqual([]);
        expect(created).not.toHaveProperty('debt');
      });

      it('returns yield_rate without trailing zeros', async () => {
        const created = await createInvestment(orgId, { investment: { yield_rate: '12.5000', yield_period: 'yearly' } });

        const detail = await send(app, 'get', accountPath(orgId, created.id), ALICE).expect(200);

        expect(detail.body.investment.yield_rate).toBe('12.5');
      });

      it('never carries an investment object on regular and debt accounts', async () => {
        const regular = await createAccount(app, ALICE, orgId);
        const debt = await createAccount(app, ALICE, orgId, { type: 'debt' });
        const details = [
          await send(app, 'get', accountPath(orgId, regular.id), ALICE).expect(200),
          await send(app, 'get', accountPath(orgId, debt.id), ALICE).expect(200),
        ];
        const lists = [
          await send(app, 'get', `${prefix}/accounts.json`, ALICE).expect(200),
          await send(app, 'get', `${prefix}/accounts.json?type=debt`, ALICE).expect(200),
        ];

        [regular, debt, ...details.map((response) => response.body)].forEach((body) =>
          expect(body).not.toHaveProperty('investment'));
        lists.forEach((list) => list.body.forEach((row: object) => expect(row).not.toHaveProperty('investment')));
      });
    });

    describe('PATCH', () => {
      it('merges the investment object partially and clears fields sent as null', async () => {
        const created = await createInvestment(orgId, { investment: FULL_INVESTMENT });

        const merged = await patch(orgId, created.id, { investment: { liquidity_days: 2 } }).expect(200);
        expect(merged.body.investment).toEqual({ ...FULL_INVESTMENT, liquidity_days: 2 });

        const cleared = await patch(orgId, created.id, { investment: { kind: null, maturity_date: null } }).expect(200);
        expect(cleared.body.investment).toEqual({ ...FULL_INVESTMENT, liquidity_days: 2, kind: null, maturity_date: null });
      });

      it('checks the paired rule on the merged state', async () => {
        const created = await createInvestment(orgId, { investment: FULL_INVESTMENT });

        const rate = await patch(orgId, created.id, { investment: { yield_rate: '3' } }).expect(200);
        expect(rate.body.investment).toMatchObject({ yield_rate: '3', yield_period: 'monthly' });
        await patch(orgId, created.id, { investment: { yield_period: null } }).expect(400);
        await patch(orgId, created.id, { investment: { yield_rate: null } }).expect(400);

        const cleared = await patch(orgId, created.id, { investment: { yield_rate: null, yield_period: null } }).expect(200);
        expect(cleared.body.investment).toMatchObject({ yield_rate: null, yield_period: null });

        await patch(orgId, created.id, { investment: { yield_rate: '3' } }).expect(400);
      });

      itRejectsATypeChange(spec, orgId);
    });

    describe('ledger', () => {
      it('allows a negative balance, with no error', async () => {
        const created = await createInvestment(orgId, { opening_date: '2026-01-01' });
        await addTransaction(orgId, created.id, '100.00').expect(201);
        await addTransaction(orgId, created.id, '-150.00', 'Withdrawal').expect(201);

        const detail = await send(app, 'get', accountPath(orgId, created.id), ALICE).expect(200);
        expect(detail.body).toMatchObject({ opening_balance: '0.00', balance: '-50.00' });
      });
    });

    describeArchivedAccount(spec, orgId, {
      title: 'archived investment',
      itTitle: 'accepts only a rename; any investment field answers 409, even one breaking the paired rule',
      fullFields: { investment: FULL_INVESTMENT },
      expected: FULL_INVESTMENT,
      lockedBodies: [
        { investment: { liquidity_days: 5 } },
        { investment: { yield_period: null } },
        { investment: {} },
        { opening_balance: '5.00' },
        { opening_balance: '0' },
      ],
      // A malformed body is rejected by the validation pipe before reaching the service.
      malformedBodies: [{ investment: { liquidity_days: -1 } }],
      assertKept: (id) => expect(detailsOf(id)?.liquidityDays).toBe(30),
    });

    describeDelete(spec, orgId, { noun: 'an investment', fullFields: { investment: FULL_INVESTMENT } });

    describeNameUniquenessAcrossTypes(spec, orgId, { seed: 'XP', others: [['regular', {}], ['debt', { type: 'debt' }]], unarchive: true });

    describeList(spec, orgId, { plural: 'investments', queryTypes: ['debt'], balanceCalls: () => AccountBalancesQuery.groupedCalls });
  });

  describeUniform404({
    type: 'investment',
    label: 'investment',
    routes: INVESTMENT_ROUTES,
    getApp: () => app,
    getRepos: () => repos,
    create: createInvestment,
    assertUnchanged: (id) => {
      expect(detailsOf(id)?.liquidityDays).toBeNull();
      expect(repos.transactions.rows.some((row) => row.accountId === id)).toBe(false);
    },
  });

  describeCaching({
    type: 'investment',
    getApp: () => app,
    create: createInvestment,
    patchBody: { investment: { liquidity_days: 3 } },
  });
});
