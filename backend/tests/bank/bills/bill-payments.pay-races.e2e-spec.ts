import type { INestApplication } from '@nestjs/common';
import { ACCOUNT_NOT_FOUND, CONTEXTS } from '../../support/bank/bank-e2e.js';
import { billPaymentPath, createBill, debt, paid, pay, provider, regular } from '../../support/bank/bills/bill-payments.fixtures.js';
import { ledgerOf } from '../../support/bank/bills/bill-payments.repo-queries.js';
import { ALICE, beforeNextTransaction, buildBankTestApp, NOT_FOUND_BODY, send, withoutTimestamp } from '../../support/bank/build-bank-test-app.js';
import type { InMemoryBankRepos } from '../../support/bank/in-memory/in-memory-bank-repos.js';

jest.mock('../../../src/bank/transactions/ledger.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-ledger.query.js'));
jest.mock('../../../src/bank/accounts/account-balances.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-ledger.query.js'));
jest.mock('../../../src/bank/provider-bills/provider-bills-summary.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-provider-bills-summary.query.js'));
jest.mock('../../../src/bank/accountant/accountant-charges.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-accountant-charges.query.js'));
jest.mock('../../../src/bank/reconciliations/reconciliation.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-reconciliation.query.js'));
jest.mock('../../../src/bank/transfers/transfer-counterpart.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-transfer-counterpart.query.js'));

// Pay races: the archive and delete checks are repeated under row locks inside the write.

describe('bill payments - pay races (e2e)', () => {
  let app: INestApplication;
  let repos: InMemoryBankRepos;

  beforeAll(async () => {
    ({ app, repos } = await buildBankTestApp());
  }, 30_000);

  afterAll(async () => {
    await app.close();
  });

  describe.each(CONTEXTS)('in the %s context', (_context, orgId) => {
    describe('races past the pre-checks (re-checked under row locks inside the write)', () => {
      const archiveNow = (id: number) => () => {
        (repos.accounts.rows.find((row) => row.id === id) as { archivedAt: Date | null }).archivedAt = new Date();
      };

      it('answers 404 when the one-off bill is deleted meanwhile, writing nothing', async () => {
        const checking = await regular(app, orgId);
        const fee = await provider(app, orgId, { due_day: null });
        const bill = await createBill(app, orgId, fee.id, checking.id);
        const locks = repos.bills.locks.length;
        beforeNextTransaction(app, () => repos.bills.delete({ id: bill.id }));

        const response = await send(app, 'post', billPaymentPath(orgId, bill.id), ALICE, paid(checking.id)).expect(404);

        expect(response.body).toEqual(NOT_FOUND_BODY);
        expect(repos.bills.locks.slice(locks)).toEqual(['pessimistic_write']);
        expect(ledgerOf(repos, fee.id)).toEqual([]);
        expect(ledgerOf(repos, checking.id)).toEqual([]);
        expect(repos.billPayments.rows.some((row) => row.billId === bill.id)).toBe(false);
      });

      it('answers 422 when the paying account is archived meanwhile, on a derived occurrence and a one-off bill', async () => {
        const checking = await regular(app, orgId);
        const loan = await debt(app, orgId);
        const locks = repos.accounts.locks.length;
        beforeNextTransaction(app, archiveNow(checking.id));

        const derived = await pay(app, orgId, loan.id, '2026-01-10', paid(checking.id)).expect(422);

        expect(withoutTimestamp(derived)).toEqual(ACCOUNT_NOT_FOUND);
        expect(repos.accounts.locks.slice(locks)).toEqual(['pessimistic_read']);
        expect(ledgerOf(repos, checking.id)).toEqual([]);
        expect(repos.billPayments.rows.some((row) => row.sourceAccountId === loan.id)).toBe(false);

        const other = await regular(app, orgId);
        const fee = await provider(app, orgId, { due_day: null });
        const bill = await createBill(app, orgId, fee.id, other.id);
        beforeNextTransaction(app, archiveNow(other.id));
        const oneOff = await send(app, 'post', billPaymentPath(orgId, bill.id), ALICE, paid(other.id)).expect(422);
        expect(withoutTimestamp(oneOff)).toEqual(ACCOUNT_NOT_FOUND);
        expect(ledgerOf(repos, fee.id)).toEqual([]);
        expect(repos.billPayments.rows.some((row) => row.billId === bill.id)).toBe(false);
      });

      it('does not re-check a paying account for a skip', async () => {
        const loan = await debt(app, orgId);
        const locks = repos.accounts.locks.length;

        await pay(app, orgId, loan.id, '2026-01-10', { status: 'skipped' }).expect(201);

        expect(repos.accounts.locks.length).toBe(locks);
      });
    });
  });
});
