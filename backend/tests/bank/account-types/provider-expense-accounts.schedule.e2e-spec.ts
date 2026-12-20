import type { INestApplication } from '@nestjs/common';
import { FULL_PROVIDER_EXPENSE, providerExpenseSpec, SCHEDULE_FIELDS } from '../../support/bank/account-types/provider-expense-accounts.fixtures.js';
import { type Body, CONTEXTS, uniqueName } from '../../support/bank/bank-e2e.js';
import { ALICE, base, buildBankTestApp, createAccount, send } from '../../support/bank/build-bank-test-app.js';
import type { InMemoryBankRepos } from '../../support/bank/in-memory/in-memory-bank-repos.js';

jest.mock('../../../src/bank/transactions/ledger.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-ledger.query.js'));
jest.mock('../../../src/bank/accounts/account-balances.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-ledger.query.js'));
jest.mock('../../../src/bank/provider-bills/provider-bills-summary.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-provider-bills-summary.query.js'));
jest.mock('../../../src/bank/transfers/transfer-counterpart.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-transfer-counterpart.query.js'));

// Provider-expense accounts: the schedule lives on the provider bills, not on the account, so the
// account answers no schedule keys and its writes only touch the bills on a currency change.

describe('provider-expense accounts (e2e)', () => {
  let app: INestApplication;
  let repos: InMemoryBankRepos;

  const { create: createProvider, accountPath, patch } = providerExpenseSpec(() => app, () => repos);

  beforeAll(async () => {
    ({ app, repos } = await buildBankTestApp());
  }, 30_000);

  afterAll(async () => {
    await app.close();
  });

  describe.each(CONTEXTS)('in the %s context', (_context, orgId) => {
    const prefix = base(orgId);

    describe('schedule lives on the provider bills', () => {
      const billsPath = (id: number) => `${prefix}/accounts/${id}/provider-bills.json`;
      const recurringOf = (id: number) => repos.bills.rows.filter((row) => row.providerAccountId === id && row.kind === 'recurring');
      const addRecurring = async (id: number, body: Body = {}) =>
        (await send(app, 'post', billsPath(id), ALICE, { kind: 'recurring', description: 'Fee', due_day: 15, ...body }).expect(201)).body;
      const addOneOff = (id: number, amount: string) =>
        send(app, 'post', billsPath(id), ALICE, { kind: 'one_off', description: 'Fine', due_date: '2026-05-05', expected_amount: amount }).expect(201);
      const amountsOf = (id: number) => repos.bills.rows.filter((row) => row.providerAccountId === id).map((row) => row.expectedAmount);

      it('answers no schedule keys, even with a single recurring bill', async () => {
        const created = await createProvider(orgId, { provider_expense: FULL_PROVIDER_EXPENSE });
        await addRecurring(created.id, { expected_amount: '12.34' });

        const detail = await send(app, 'get', accountPath(orgId, created.id), ALICE).expect(200);

        expect(detail.body.provider_expense).toEqual(FULL_PROVIDER_EXPENSE);
        SCHEDULE_FIELDS.forEach(([key]) => expect(detail.body.provider_expense).not.toHaveProperty(key));
        expect(detail.body.provider_expense).not.toHaveProperty('paying_account');
      });

      it('creates no bill on create and leaves the bills alone on a PATCH or a rename', async () => {
        const created = await createProvider(orgId, { provider_expense: FULL_PROVIDER_EXPENSE });
        expect(recurringOf(created.id)).toEqual([]);

        const bill = await addRecurring(created.id, { description: 'Custom' });
        await patch(orgId, created.id, { name: uniqueName('Renamed'), notes: 'n', provider_expense: { for_accountant: true } }).expect(200);

        expect(recurringOf(created.id)).toEqual([expect.objectContaining({ id: bill.id, description: 'Custom', dueDay: 15 })]);
      });

      it('rescales every bill (both kinds) on a currency change', async () => {
        const created = await createProvider(orgId);
        await addRecurring(created.id, { expected_amount: '200.00' });
        await addOneOff(created.id, '50.00');

        await patch(orgId, created.id, { currency: 'JPY' }).expect(200);

        expect(amountsOf(created.id).sort()).toEqual([200n, 50n].sort());
      });

      it('rejects an unrepresentable bill amount with 400 (the transaction rolls the rest back)', async () => {
        const created = await createProvider(orgId);
        await addRecurring(created.id, { expected_amount: '200.00' });
        await addOneOff(created.id, '12.50');

        await patch(orgId, created.id, { currency: 'JPY' }).expect(400);

        expect(amountsOf(created.id)).toContain(1250n);
      });

      it('answers 422 when a bill\'s paying account does not fit the new currency', async () => {
        const created = await createProvider(orgId);
        const paying = await createAccount(app, ALICE, orgId, { name: uniqueName('Checking') });
        await addRecurring(created.id, { paying_account_id: paying.id, expected_amount: '300.00' });

        const response = await patch(orgId, created.id, { currency: 'USD' }).expect(422);

        expect(response.body.error.code).toBe('CURRENCY_MISMATCH');
      });
    });
  });
});
