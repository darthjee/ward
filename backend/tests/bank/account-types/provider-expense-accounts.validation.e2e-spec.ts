import type { INestApplication } from '@nestjs/common';
import { itRejectsNestedBodies } from '../../support/bank/account-types/account-type-validation.js';
import { providerExpenseSpec, SCHEDULE_FIELDS } from '../../support/bank/account-types/provider-expense-accounts.fixtures.js';
import { type Body, CONTEXTS, uniqueName } from '../../support/bank/bank-e2e.js';
import { ALICE, base, buildBankTestApp, createAccount, send } from '../../support/bank/build-bank-test-app.js';
import type { InMemoryBankRepos } from '../../support/bank/in-memory/in-memory-bank-repos.js';

jest.mock('../../../src/bank/transactions/ledger.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-ledger.query.js'));
jest.mock('../../../src/bank/accounts/account-balances.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-ledger.query.js'));
jest.mock('../../../src/bank/provider-bills/provider-bills-summary.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-provider-bills-summary.query.js'));
jest.mock('../../../src/bank/transfers/transfer-counterpart.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-transfer-counterpart.query.js'));

// Provider-expense accounts: the validation of the nested `provider_expense` object (and of the
// nested objects of the other types next to it), on create and PATCH, in both owner contexts.

describe('provider-expense accounts (e2e)', () => {
  let app: INestApplication;
  let repos: InMemoryBankRepos;

  const spec = providerExpenseSpec(() => app, () => repos);
  const { create: createProvider, patch, detailsOf } = spec;

  beforeAll(async () => {
    ({ app, repos } = await buildBankTestApp());
  }, 30_000);

  afterAll(async () => {
    await app.close();
  });

  describe.each(CONTEXTS)('in the %s context', (_context, orgId) => {
    const prefix = base(orgId);

    describe('validation', () => {
      itRejectsNestedBodies(spec, orgId, {
        cases: [
          ...SCHEDULE_FIELDS.map(([key, value]): [string, Body] => [`the schedule key ${key}`, { [key]: value }]),
          ['a schedule key next to an accountant field', { for_accountant: true, due_day: 5 }],
          ['a 33-character provider_tax_id', { provider_tax_id: 'x'.repeat(33) }],
          ['a numeric provider_tax_id', { provider_tax_id: 123 }],
          ['a null for_accountant', { for_accountant: null }],
          ['a string for_accountant', { for_accountant: 'yes' }],
          ['an unknown field inside provider_expense', { color: 'red' }],
          ['sent_to_accountant_at (out of scope)', { sent_to_accountant_at: '2026-01-01T00:00:00Z' }],
        ],
        assertPristine: (id) => expect(detailsOf(id)).toMatchObject({ forAccountant: true, providerTaxId: null }),
      });

      it('accepts a 32-character tax id', async () => {
        const created = await createProvider(orgId, { provider_expense: { provider_tax_id: 'x'.repeat(32) } });

        expect(created.provider_expense).toEqual({ for_accountant: true, provider_tax_id: 'x'.repeat(32) });
      });

      it('still accepts and returns the debt schedule fields', async () => {
        const debt = await createAccount(app, ALICE, orgId, {
          type: 'debt',
          name: uniqueName('Loan'),
          debt: { due_day: 5, bills_from: '2026-01-01', show_in_calendar: false },
        });
        expect(debt.debt).toMatchObject({ due_day: 5, bills_from: '2026-01-01', show_in_calendar: false, paying_account: null });

        const patched = await patch(orgId, debt.id, { debt: { due_day: 7, show_in_calendar: true } }).expect(200);
        expect(patched.body.debt).toMatchObject({ due_day: 7, bills_from: '2026-01-01', show_in_calendar: true });
      });

      it('rejects a null provider_expense object', async () => {
        await send(app, 'post', `${prefix}/accounts.json`, ALICE, {
          type: 'provider_expense',
          name: uniqueName('Bad'),
          provider_expense: null,
        }).expect(400);

        const created = await createProvider(orgId);
        await patch(orgId, created.id, { provider_expense: null }).expect(400);
      });

      it('rejects a provider_expense object on regular, debt and investment accounts, on create and PATCH', async () => {
        for (const type of ['regular', 'debt', 'investment']) {
          await send(app, 'post', `${prefix}/accounts.json`, ALICE, {
            type,
            name: uniqueName('Other'),
            provider_expense: {},
          }).expect(400);

          const other = await createAccount(app, ALICE, orgId, { type });
          await patch(orgId, other.id, { provider_expense: { for_accountant: true } }).expect(400);
        }
      });

      it('rejects a debt or investment object on a provider account, on create and PATCH', async () => {
        const created = await createProvider(orgId);

        for (const foreign of [{ debt: { due_day: 1 } }, { investment: { kind: 'fund' } }]) {
          await send(app, 'post', `${prefix}/accounts.json`, ALICE, {
            type: 'provider_expense',
            name: uniqueName('Provider'),
            ...foreign,
          }).expect(400);
          await patch(orgId, created.id, foreign).expect(400);
        }
      });
    });
  });
});
