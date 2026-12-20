import type { INestApplication } from '@nestjs/common';
import type { ProviderExpenseResponse } from '../../../src/bank/account-types/provider-expense-details.js';
import { describeCaching, describeUniform404 } from '../../support/bank/account-types/account-type-e2e.js';
import {
  describeArchivedAccount,
  describeDelete,
  describeList,
  describeNameUniquenessAcrossTypes,
  itLocksTheCurrencyAfterTransactions,
  itRejectsATypeChange,
} from '../../support/bank/account-types/account-type-scenarios.js';
import {
  DEFAULT_PROVIDER_EXPENSE,
  FULL_PROVIDER_EXPENSE,
  FULL_PROVIDER_EXPENSE_RESPONSE,
  PROVIDER_ROUTES,
  providerExpenseSpec,
} from '../../support/bank/account-types/provider-expense-accounts.fixtures.js';
import { CONTEXTS } from '../../support/bank/bank-e2e.js';
import { ALICE, base, buildBankTestApp, createAccount, send } from '../../support/bank/build-bank-test-app.js';
import type { InMemoryBankRepos } from '../../support/bank/in-memory/in-memory-bank-repos.js';
import { AccountBalancesQuery } from '../../support/bank/in-memory/in-memory-ledger.query.js';
import { ownerKeysIn } from '../../support/bank/owner-matrix.js';

jest.mock('../../../src/bank/transactions/ledger.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-ledger.query.js'));
jest.mock('../../../src/bank/accounts/account-balances.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-ledger.query.js'));
jest.mock('../../../src/bank/provider-bills/provider-bills-summary.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-provider-bills-summary.query.js'));
jest.mock('../../../src/bank/transfers/transfer-counterpart.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-transfer-counterpart.query.js'));

// Provider-expense accounts (docs/agents/modules/bank/provider-expense.md,
// docs/agents/backend/routes/bank.md): the generic account routes with `type: provider_expense` and a nested
// `provider_expense` object, in both owner contexts. The nested-object validation, the provider-bill
// schedule and the `bills_summary` list field live in the sibling `provider-expense-accounts.*` specs.

describe('provider-expense accounts (e2e)', () => {
  let app: INestApplication;
  let repos: InMemoryBankRepos;

  const spec = providerExpenseSpec(() => app, () => repos);
  const { create: createProvider, accountPath, patch, detailsOf } = spec;
  const addTransaction = (orgId: number | null, id: number, amount: string, description = 'Charge') =>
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
      it('creates a provider account without an object, with a defaults details row', async () => {
        const created = await createProvider(orgId);

        expect(created).toMatchObject({ type: 'provider_expense', balance: '0.00', provider_expense: DEFAULT_PROVIDER_EXPENSE });
        expect(detailsOf(created.id)).toMatchObject({ forAccountant: true, providerTaxId: null });

        const detail = await send(app, 'get', accountPath(orgId, created.id), ALICE).expect(200);
        expect(detail.body.provider_expense).toEqual(DEFAULT_PROVIDER_EXPENSE);
      });

      it('creates a provider account with a full object', async () => {
        const created = await createProvider(orgId, { provider_expense: FULL_PROVIDER_EXPENSE, notes: 'Monthly fee' });

        expect(created.provider_expense).toEqual(FULL_PROVIDER_EXPENSE_RESPONSE);
        expect(created.notes).toBe('Monthly fee');
        expect(detailsOf(created.id)).toMatchObject({ forAccountant: false, providerTaxId: '12.345.678/0001-90' });
      });

      it('trims the tax id and stores a blank one as null', async () => {
        const trimmed = await createProvider(orgId, { provider_expense: { provider_tax_id: '  123.456  ' } });
        const blank = await createProvider(orgId, { provider_expense: { provider_tax_id: '   ' } });

        expect((trimmed.provider_expense as ProviderExpenseResponse).provider_tax_id).toBe('123.456');
        expect((blank.provider_expense as ProviderExpenseResponse).provider_tax_id).toBeNull();
      });

      it.each(['0.00', '150.00', '-80.00'])('accepts the opening balance %p', async (opening) => {
        const created = await createProvider(orgId, { opening_balance: opening });

        expect(created.opening_balance).toBe(opening);
      });
    });

    describe('responses', () => {
      it('carries the provider_expense object on list rows, detail, create, PATCH, archive and unarchive', async () => {
        const created = await createProvider(orgId, { provider_expense: FULL_PROVIDER_EXPENSE });
        const responses = [
          await send(app, 'get', accountPath(orgId, created.id), ALICE).expect(200),
          await patch(orgId, created.id, { notes: 'n' }).expect(200),
          await send(app, 'post', `${prefix}/accounts/${created.id}/archive.json`, ALICE).expect(200),
          await send(app, 'post', `${prefix}/accounts/${created.id}/unarchive.json`, ALICE).expect(200),
        ];
        const list = await send(app, 'get', `${prefix}/accounts.json?type=provider_expense`, ALICE).expect(200);

        responses.forEach((response) => expect(response.body.provider_expense).toEqual(FULL_PROVIDER_EXPENSE_RESPONSE));
        expect(list.body.find((row: { id: number }) => row.id === created.id).provider_expense).toEqual(FULL_PROVIDER_EXPENSE_RESPONSE);
        expect(ownerKeysIn([created, list.body, ...responses.map((response) => response.body)])).toEqual([]);
        expect(created).not.toHaveProperty('debt');
        expect(created).not.toHaveProperty('investment');
      });

      it('never carries a provider_expense object on regular, debt and investment accounts', async () => {
        const others = [
          await createAccount(app, ALICE, orgId),
          await createAccount(app, ALICE, orgId, { type: 'debt' }),
          await createAccount(app, ALICE, orgId, { type: 'investment' }),
        ];
        const details = await Promise.all(others.map((other) => send(app, 'get', accountPath(orgId, other.id), ALICE).expect(200)));

        [...others, ...details.map((response) => response.body)].forEach((body) =>
          expect(body).not.toHaveProperty('provider_expense'));
      });
    });

    describe('PATCH', () => {
      it('merges the object partially and clears the tax id sent as null (round-trip)', async () => {
        const created = await createProvider(orgId, { provider_expense: FULL_PROVIDER_EXPENSE });

        const merged = await patch(orgId, created.id, { provider_expense: { for_accountant: true } }).expect(200);
        expect(merged.body.provider_expense).toEqual({ ...FULL_PROVIDER_EXPENSE, for_accountant: true });

        const cleared = await patch(orgId, created.id, { provider_expense: { provider_tax_id: null } }).expect(200);
        expect(cleared.body.provider_expense).toEqual({ for_accountant: true, provider_tax_id: null });

        const detail = await send(app, 'get', accountPath(orgId, created.id), ALICE).expect(200);
        expect(detail.body.provider_expense).toEqual({ for_accountant: true, provider_tax_id: null });
        expect(detailsOf(created.id)).toMatchObject({ forAccountant: true, providerTaxId: null });
      });

      itRejectsATypeChange(spec, orgId);

      it('changes the currency of a provider without transactions, keeping the accountant fields', async () => {
        const created = await createProvider(orgId, { provider_expense: FULL_PROVIDER_EXPENSE });

        const changed = await patch(orgId, created.id, { currency: 'JPY' }).expect(200);

        expect(changed.body).toMatchObject({ currency: 'JPY', provider_expense: FULL_PROVIDER_EXPENSE });
      });

      itLocksTheCurrencyAfterTransactions(spec, orgId, { noun: 'the provider account', fields: { opening_date: '2026-01-01' } });
    });

    describe('ledger', () => {
      it('records charges (negative) and payments (positive) through the generic transaction routes', async () => {
        const created = await createProvider(orgId, { opening_date: '2026-01-01' });

        await addTransaction(orgId, created.id, '-210.37').expect(201);
        let detail = await send(app, 'get', accountPath(orgId, created.id), ALICE).expect(200);
        expect(detail.body.balance).toBe('-210.37');

        await addTransaction(orgId, created.id, '300.00', 'Payment').expect(201);
        detail = await send(app, 'get', accountPath(orgId, created.id), ALICE).expect(200);
        expect(detail.body.balance).toBe('89.63');

        const transactions = await send(app, 'get', `${prefix}/accounts/${created.id}/transactions.json`, ALICE).expect(200);
        expect(JSON.stringify(transactions.body)).toContain('-210.37');
      });
    });

    describeArchivedAccount(spec, orgId, {
      title: 'archived provider account',
      itTitle: 'accepts only a rename; any provider_expense field answers 409 (format errors stay 400)',
      fullFields: { provider_expense: FULL_PROVIDER_EXPENSE },
      expected: FULL_PROVIDER_EXPENSE_RESPONSE,
      lockedBodies: [
        { provider_expense: { for_accountant: true } },
        { provider_expense: { provider_tax_id: null } },
        { provider_expense: {} },
      ],
      malformedBodies: [{ provider_expense: { due_day: 5 } }, { provider_expense: { provider_tax_id: 'x'.repeat(33) } }],
      assertKept: (id) => expect(detailsOf(id)).toMatchObject({ forAccountant: false, providerTaxId: '12.345.678/0001-90' }),
    });

    describeDelete(spec, orgId, { noun: 'a provider account', fullFields: { provider_expense: FULL_PROVIDER_EXPENSE } });

    describeNameUniquenessAcrossTypes(spec, orgId, { seed: 'Vivo', others: [['regular', {}]], unarchive: false });

    describeList(spec, orgId, {
      plural: 'provider accounts',
      listTitle: 'lists only provider accounts, which never appear under the other types',
      queryTypes: ['regular', 'debt', 'investment'],
      balanceCalls: () => AccountBalancesQuery.groupedCalls,
      untouched: { what: 'the bills', calls: () => (repos.bills as unknown as { findCalls: number }).findCalls },
    });
  });

  describeUniform404({
    type: 'provider_expense',
    label: 'provider',
    routes: PROVIDER_ROUTES,
    getApp: () => app,
    getRepos: () => repos,
    create: createProvider,
    assertUnchanged: (id) => {
      expect(detailsOf(id)).toMatchObject({ forAccountant: true, providerTaxId: null });
      expect(repos.transactions.rows.some((row) => row.accountId === id)).toBe(false);
    },
  });

  describeCaching({
    type: 'provider_expense',
    getApp: () => app,
    create: createProvider,
    patchBody: { provider_expense: { for_accountant: false } },
  });
});
