import type { INestApplication } from '@nestjs/common';
import { CONTEXTS } from '../../support/bank/bank-e2e.js';
import { billPath, createBill, provider } from '../../support/bank/bills/bills.fixtures.js';
import { addPayment } from '../../support/bank/bills/bills.repo-queries.js';
import { ALICE, beforeNextTransaction, buildBankTestApp, NOT_FOUND_BODY, send } from '../../support/bank/build-bank-test-app.js';
import type { InMemoryBankRepos } from '../../support/bank/in-memory/in-memory-bank-repos.js';

jest.mock('../../../src/bank/transactions/ledger.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-ledger.query.js'));
jest.mock('../../../src/bank/accounts/account-balances.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-ledger.query.js'));
jest.mock('../../../src/bank/provider-bills/provider-bills-summary.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-provider-bills-summary.query.js'));

// One-off bill races (bills.md, *One-off bills*): a payment recorded or a bill moved between the pre-checks and the bill row lock.

describe('one-off bills - races (e2e)', () => {
  let app: INestApplication;
  let repos: InMemoryBankRepos;

  beforeAll(async () => {
    ({ app, repos } = await buildBankTestApp());
  }, 30_000);

  afterAll(async () => {
    await app.close();
  });

  describe.each(CONTEXTS)('in the %s context', (_context, orgId) => {
    describe('races past the pre-checks (payment read under the bill row lock)', () => {
      it('answers 409 on delete when a payment is recorded meanwhile, keeping the bill and the payment', async () => {
        const { fee, bill } = await createBill(app, orgId);
        const locks = repos.bills.locks.length;
        beforeNextTransaction(app, () => addPayment(repos, fee.id, bill.id, 'paid'));

        const response = await send(app, 'delete', billPath(orgId, bill.id), ALICE).expect(409);

        expect(response.body.error.code).toBe('BILL_PAID');
        expect(repos.bills.locks.slice(locks)).toEqual(['pessimistic_write']);
        expect(repos.bills.rows.some((row) => row.id === bill.id)).toBe(true);
        expect(repos.billPayments.rows.find((row) => row.billId === bill.id)).toMatchObject({ status: 'paid', sourceAccountId: fee.id });
      });

      it('answers 409 on a provider change when a payment is recorded meanwhile, leaving the payment on its provider', async () => {
        const { fee, bill } = await createBill(app, orgId);
        const other = await provider(app, orgId);
        beforeNextTransaction(app, () => addPayment(repos, fee.id, bill.id, 'paid'));

        const response = await send(app, 'patch', billPath(orgId, bill.id), ALICE, { provider_account_id: other.id }).expect(409);

        expect(response.body.error.code).toBe('BILL_PAID');
        expect(repos.bills.rows.find((row) => row.id === bill.id)).toMatchObject({ providerAccountId: fee.id });
        expect(repos.billPayments.rows.find((row) => row.billId === bill.id)).toMatchObject({ sourceAccountId: fee.id });
      });

      it('answers the uniform 404 when the bill is deleted or moved meanwhile', async () => {
        const { bill } = await createBill(app, orgId);
        beforeNextTransaction(app, () => repos.bills.delete({ id: bill.id }));
        expect((await send(app, 'patch', billPath(orgId, bill.id), ALICE, { description: 'Late' }).expect(404)).body).toEqual(NOT_FOUND_BODY);

        const moved = await createBill(app, orgId);
        const other = await provider(app, orgId);
        beforeNextTransaction(app, () => {
          (repos.bills.rows.find((row) => row.id === moved.bill.id) as { providerAccountId: number }).providerAccountId = other.id;
        });
        expect((await send(app, 'delete', billPath(orgId, moved.bill.id), ALICE).expect(404)).body).toEqual(NOT_FOUND_BODY);
        expect(repos.bills.rows.some((row) => row.id === moved.bill.id)).toBe(true);
      });
    });
  });
});
