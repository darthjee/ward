import type { INestApplication } from '@nestjs/common';
import { describeCaching, describeUniform404 } from '../../support/bank/account-types/account-type-e2e.js';
import {
  describeArchivedAccount,
  describeDelete,
  describeList,
  describeNameUniquenessAcrossTypes,
  itLocksTheCurrencyAfterTransactions,
  itRejectsATypeChange,
} from '../../support/bank/account-types/account-type-scenarios.js';
import { DEBT_ROUTES, debtSpec, DEFAULT_DEBT, FULL_DEBT, FULL_DEBT_RESPONSE } from '../../support/bank/account-types/debt-accounts.fixtures.js';
import { CONTEXTS } from '../../support/bank/bank-e2e.js';
import { ALICE, base, buildBankTestApp, createAccount, send } from '../../support/bank/build-bank-test-app.js';
import type { InMemoryBankRepos } from '../../support/bank/in-memory/in-memory-bank-repos.js';
import { AccountBalancesQuery } from '../../support/bank/in-memory/in-memory-ledger.query.js';
import { ownerKeysIn } from '../../support/bank/owner-matrix.js';

jest.mock('../../../src/bank/transactions/ledger.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-ledger.query.js'));
jest.mock('../../../src/bank/accounts/account-balances.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-ledger.query.js'));
jest.mock('../../../src/bank/provider-bills/provider-bills-summary.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-provider-bills-summary.query.js'));
jest.mock('../../../src/bank/transfers/transfer-counterpart.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-transfer-counterpart.query.js'));

// Debt accounts (docs/agents/modules/bank/debt.md, docs/agents/backend/routes/bank.md): the generic
// account routes with `type: debt` and a nested `debt` object, in both owner contexts. The
// nested-object validation and the logging guard live in `debt-accounts.validation.e2e-spec.ts`.

describe('debt accounts (e2e)', () => {
  let app: INestApplication;
  let repos: InMemoryBankRepos;

  const spec = debtSpec(() => app, () => repos);
  const { create: createDebt, accountPath, patch, detailsOf } = spec;

  beforeAll(async () => {
    ({ app, repos } = await buildBankTestApp());
  }, 30_000);

  afterAll(async () => {
    await app.close();
  });

  describe.each(CONTEXTS)('in the %s context', (_context, orgId) => {
    const prefix = base(orgId);

    describe('create', () => {
      it('creates a debt without a debt object, with a default details row', async () => {
        const created = await createDebt(orgId);

        expect(created).toMatchObject({ type: 'debt', debt: DEFAULT_DEBT });
        expect(detailsOf(created.id)).toMatchObject({
          interestRate: null,
          interestPeriod: null,
          instalmentAmount: null,
          instalmentFrequency: 'monthly',
          dueDay: null,
          dueMonth: null,
          instalmentCount: null,
        });
      });

      it('creates a debt with a full debt object', async () => {
        const created = await createDebt(orgId, { debt: FULL_DEBT, opening_balance: '-10000.00' });

        expect(created.debt).toEqual(FULL_DEBT_RESPONSE);
        expect(created.opening_balance).toBe('-10000.00');
        expect(detailsOf(created.id)?.instalmentAmount).toBe(50000n);
      });

      it('formats the instalment amount in the account currency exponent', async () => {
        const created = await createDebt(orgId, { currency: 'JPY', debt: { instalment_amount: '500' } });

        expect(created.debt).toMatchObject({ instalment_amount: '500' });
      });

      it.each(['-10000.00', '0', '250.00'])('accepts the opening balance %p', async (opening) => {
        const created = await createDebt(orgId, { opening_balance: opening });

        expect(created.opening_balance).toBe(opening === '0' ? '0.00' : opening);
      });

      it('still applies the common-field validation', async () => {
        await send(app, 'post', `${prefix}/accounts.json`, ALICE, { type: 'debt' }).expect(400);
        await send(app, 'post', `${prefix}/accounts.json`, ALICE, { type: 'debt', name: 'x', user_id: 1 }).expect(400);
      });
    });

    describe('responses', () => {
      it('carries the debt object on list rows, detail, PATCH, archive and unarchive', async () => {
        const created = await createDebt(orgId, { debt: FULL_DEBT });
        const responses = [
          await send(app, 'get', `${prefix}/accounts/${created.id}.json`, ALICE).expect(200),
          await patch(orgId, created.id, { notes: 'n' }).expect(200),
          await send(app, 'post', `${prefix}/accounts/${created.id}/archive.json`, ALICE).expect(200),
          await send(app, 'post', `${prefix}/accounts/${created.id}/unarchive.json`, ALICE).expect(200),
        ];
        const list = await send(app, 'get', `${prefix}/accounts.json?type=debt`, ALICE).expect(200);

        responses.forEach((response) => expect(response.body.debt).toEqual(FULL_DEBT_RESPONSE));
        expect(list.body.find((row: { id: number }) => row.id === created.id).debt).toEqual(FULL_DEBT_RESPONSE);
        expect(ownerKeysIn([created, list.body, ...responses.map((response) => response.body)])).toEqual([]);
      });

      it('never carries a debt object on regular accounts', async () => {
        const regular = await createAccount(app, ALICE, orgId);
        const detail = await send(app, 'get', `${prefix}/accounts/${regular.id}.json`, ALICE).expect(200);
        const list = await send(app, 'get', `${prefix}/accounts.json`, ALICE).expect(200);

        expect(regular).not.toHaveProperty('debt');
        expect(detail.body).not.toHaveProperty('debt');
        list.body.forEach((row: object) => expect(row).not.toHaveProperty('debt'));
      });
    });

    describe('PATCH', () => {
      it('merges the debt object partially and clears fields sent as null', async () => {
        const created = await createDebt(orgId, { debt: FULL_DEBT });

        const merged = await patch(orgId, created.id, { debt: { due_day: 20 } }).expect(200);
        expect(merged.body.debt).toEqual({ ...FULL_DEBT_RESPONSE, due_day: 20 });

        const cleared = await patch(orgId, created.id, { debt: { instalment_amount: null, instalment_count: null } }).expect(200);
        expect(cleared.body.debt).toEqual({ ...FULL_DEBT_RESPONSE, due_day: 20, instalment_amount: null, instalment_count: null });
      });

      it('checks the paired rules on the merged state', async () => {
        const created = await createDebt(orgId, { debt: FULL_DEBT });

        await patch(orgId, created.id, { debt: { interest_rate: '2.5' } }).expect(200);
        await patch(orgId, created.id, { debt: { interest_period: null } }).expect(400);
        await patch(orgId, created.id, { debt: { interest_rate: null } }).expect(400);

        const cleared = await patch(orgId, created.id, { debt: { interest_rate: null, interest_period: null } }).expect(200);
        expect(cleared.body.debt).toMatchObject({ interest_rate: null, interest_period: null });
      });

      it('clears due_month when switching yearly to monthly, and requires it back for yearly', async () => {
        const created = await createDebt(orgId, { debt: FULL_DEBT });

        const monthly = await patch(orgId, created.id, { debt: { instalment_frequency: 'monthly' } }).expect(200);
        expect(monthly.body.debt).toMatchObject({ instalment_frequency: 'monthly', due_month: null });

        await patch(orgId, created.id, { debt: { due_month: 4 } }).expect(400);
        await patch(orgId, created.id, { debt: { instalment_frequency: 'yearly' } }).expect(400);

        const yearly = await patch(orgId, created.id, { debt: { instalment_frequency: 'yearly', due_month: 7 } }).expect(200);
        expect(yearly.body.debt).toMatchObject({ instalment_frequency: 'yearly', due_month: 7 });
      });

      itRejectsATypeChange(spec, orgId);

      it('rescales the instalment amount on a currency change before any transaction', async () => {
        const created = await createDebt(orgId, { debt: { instalment_amount: '500.00' } });

        const changed = await patch(orgId, created.id, { currency: 'JPY' }).expect(200);

        expect(changed.body).toMatchObject({ currency: 'JPY', debt: { instalment_amount: '500' } });
        expect(detailsOf(created.id)?.instalmentAmount).toBe(500n);
      });

      it('rejects a currency that cannot represent the instalment amount (12.50 BRL to JPY)', async () => {
        const created = await createDebt(orgId, { debt: { instalment_amount: '12.50' } });

        await patch(orgId, created.id, { currency: 'JPY' }).expect(400);

        const detail = await send(app, 'get', accountPath(orgId, created.id), ALICE).expect(200);
        expect(detail.body).toMatchObject({ currency: 'BRL', debt: { instalment_amount: '12.50' } });
      });

      itLocksTheCurrencyAfterTransactions(spec, orgId, {
        noun: 'the debt',
        fields: { opening_date: '2026-01-01', debt: { instalment_amount: '500.00' } },
      });
    });

    describe('ledger', () => {
      it('allows an overpayment (the balance going positive)', async () => {
        const created = await createDebt(orgId, { opening_date: '2026-01-01', opening_balance: '-100.00' });
        await send(app, 'post', `${prefix}/accounts/${created.id}/transactions.json`, ALICE, {
          date: '2026-01-02',
          amount: '150.00',
          description: 'Payment',
        }).expect(201);

        const detail = await send(app, 'get', accountPath(orgId, created.id), ALICE).expect(200);
        expect(detail.body.balance).toBe('50.00');
      });
    });

    describeArchivedAccount(spec, orgId, {
      title: 'archived debt',
      itTitle: 'accepts only a rename; any debt field answers 409, even an invalid one',
      fullFields: { debt: FULL_DEBT },
      expected: FULL_DEBT_RESPONSE,
      // `interest_period: null` alone breaks the merged rate/period rule: still 409, not 400.
      lockedBodies: [{ debt: { due_day: 5 } }, { debt: { interest_period: null } }, { debt: { instalment_frequency: 'yearly' } }],
      // A malformed body is rejected by the validation pipe before reaching the service.
      malformedBodies: [{ debt: { due_day: 99 } }],
      assertKept: (id) => expect(detailsOf(id)?.dueDay).toBe(10),
    });

    describeDelete(spec, orgId, { noun: 'a debt', fullFields: { debt: FULL_DEBT } });

    describeNameUniquenessAcrossTypes(spec, orgId, { seed: 'Nubank', others: [['regular', {}]], unarchive: true });

    describeList(spec, orgId, { plural: 'debts', queryTypes: [], balanceCalls: () => AccountBalancesQuery.groupedCalls });
  });

  describeUniform404({
    type: 'debt',
    label: 'debt',
    routes: DEBT_ROUTES,
    getApp: () => app,
    getRepos: () => repos,
    create: createDebt,
    assertUnchanged: (id) => expect(detailsOf(id)?.dueDay).toBeNull(),
  });

  describeCaching({ type: 'debt', getApp: () => app, create: createDebt, patchBody: { debt: { due_day: 3 } } });
});
