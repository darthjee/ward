import type { INestApplication } from '@nestjs/common';
import { todayUtc } from '../ledger-date.js';
import { addDays } from '../occurrence-generator.js';
import { ACCOUNT_NOT_FOUND, type Body, CONTEXTS, uniqueName } from './support/bank-e2e.js';
import {
  archive,
  billPaymentPath,
  calendarRow,
  createBill,
  debt,
  paid,
  pay,
  payBill,
  provider,
  regular,
} from './support/bill-payments.fixtures.js';
import { billOf, ledgerOf } from './support/bill-payments.repo-queries.js';
import {
  ALICE,
  ALICE_ORG,
  base,
  beforeNextTransaction,
  BOB,
  buildBankTestApp,
  NOT_FOUND_BODY,
  send,
  withoutTimestamp,
} from './support/build-bank-test-app.js';
import type { InMemoryBankRepos } from './support/in-memory-bank-repos.js';
import { ownerKeysIn } from './support/owner-matrix.js';

jest.mock('../ledger.query.js', () => jest.requireActual('./support/in-memory-ledger.query.js'));
jest.mock('../account-balances.query.js', () => jest.requireActual('./support/in-memory-ledger.query.js'));
jest.mock('../provider-bills-summary.query.js', () => jest.requireActual('./support/in-memory-provider-bills-summary.query.js'));
jest.mock('../accountant-charges.query.js', () => jest.requireActual('./support/in-memory-accountant-charges.query.js'));
jest.mock('../reconciliation.query.js', () => jest.requireActual('./support/in-memory-reconciliation.query.js'));
jest.mock('../transfer-counterpart.query.js', () => jest.requireActual('./support/in-memory-transfer-counterpart.query.js'));

describe('bill payments - pay (e2e)', () => {
  let app: INestApplication;
  let repos: InMemoryBankRepos;

  beforeAll(async () => {
    ({ app, repos } = await buildBankTestApp());
  }, 30_000);

  afterAll(async () => {
    await app.close();
  });

  describe.each(CONTEXTS)('in the %s context', (_context, orgId) => {
    describe('pay', () => {
      it('pays a debt occurrence: + on the debt, − on the paying account, dated paid_on, described', async () => {
        const checking = await regular(app, orgId);
        const loan = await debt(app, orgId, {}, { name: 'Car loan' + uniqueName('') });

        const response = await pay(app, orgId, loan.id, '2026-01-10', paid(checking.id)).expect(201);

        expect(response.headers['cache-control']).toBe('no-store');
        expect(response.headers['x-cache-invalidate']).toBe(base(orgId));
        expect(response.body).toEqual({
          kind: 'debt',
          source_account: { id: loan.id, name: loan.name, type: 'debt' },
          bill: null,
          source_bill: null,
          nominal_date: '2026-01-10',
          effective_date: '2026-01-12',
          expected_amount: '500.00',
          currency: 'BRL',
          status: 'paid',
          payment: {
            id: expect.any(Number),
            status: 'paid',
            paid_on: '2026-01-12',
            amount: '490.00',
            paying_account: { id: checking.id, name: checking.name },
          },
          default_paying_account: null,
        });
        expect(ownerKeysIn(response.body)).toEqual([]);
        const description = `${loan.name} — 2026-01-10`;
        expect(ledgerOf(repos, loan.id)).toEqual([{ date: '2026-01-12', amount: 49000n, description }]);
        expect(ledgerOf(repos, checking.id)).toEqual([{ date: '2026-01-12', amount: -49000n, description }]);
        expect(await calendarRow(app, orgId, loan.id)).toMatchObject({ status: 'paid' });
      });

      it('stamps a provider payment with the provider\'s recurring bill, and a debt payment with none', async () => {
        const vivo = await provider(app, orgId);
        const loan = await debt(app, orgId);
        const recurring = repos.bills.rows.find((row) => row.providerAccountId === vivo.id && row.kind === 'recurring') as { id: number };

        await payBill(app, orgId, recurring.id, '2026-02-05', { status: 'skipped' }).expect(201);
        await pay(app, orgId, loan.id, '2026-02-10', { status: 'skipped' }).expect(201);
        await payBill(app, orgId, recurring.id, '2026-02-05', { status: 'skipped' }).expect(409);

        const rows = repos.billPayments.rows;
        expect(rows.find((row) => row.sourceAccountId === vivo.id)).toMatchObject({ billId: null, providerBillId: recurring.id });
        expect(rows.find((row) => row.sourceAccountId === loan.id)).toMatchObject({ billId: null, providerBillId: null });
        // Leave the shared calendar as found: no open or overdue occurrences of these accounts.
        await repos.accounts.delete({ id: vivo.id });
        await repos.accounts.delete({ id: loan.id });
      });

      it('truncates a long description by code points, keeping the date', async () => {
        const checking = await regular(app, orgId);
        const loan = await debt(app, orgId, {}, { name: '😀'.repeat(240) + uniqueName('') });

        await pay(app, orgId, loan.id, '2026-01-10', paid(checking.id)).expect(201);

        const [{ description }] = ledgerOf(repos, loan.id);
        expect([...description]).toHaveLength(255);
        expect(description.endsWith(' — 2026-01-10')).toBe(true);
      });

      it('pays a provider occurrence with the charge by default, and the charge reaches the hand-off', async () => {
        const checking = await regular(app, orgId);
        const fee = await provider(app, orgId);

        await payBill(app, orgId, billOf(repos, fee.id), '2026-01-05', paid(checking.id, { paid_on: '2026-01-06', amount: '200.00' })).expect(201);

        expect(ledgerOf(repos, fee.id).map(({ amount }) => amount)).toEqual([20000n, -20000n]);
        expect(ledgerOf(repos, checking.id).map(({ amount }) => amount)).toEqual([-20000n]);
        const preview = await send(app, 'get', `${base(orgId)}/accountant/charges.json?from=2026-01-01&to=2026-01-31`, ALICE).expect(200);
        expect(preview.body.charges).toEqual([
          expect.objectContaining({ date: '2026-01-06', amount: '-200.00', sent_to_accountant_at: null, account: expect.objectContaining({ id: fee.id }) }),
        ]);
      });

      it('pays a provider occurrence without the charge when record_charge is false', async () => {
        const checking = await regular(app, orgId);
        const fee = await provider(app, orgId);

        await payBill(app, orgId, billOf(repos, fee.id), '2026-01-05', paid(checking.id, { record_charge: false })).expect(201);

        expect(ledgerOf(repos, fee.id).map(({ amount }) => amount)).toEqual([49000n]);
      });

      it('pays a one-off bill (no shift), described with the bill description, with and without the charge', async () => {
        const checking = await regular(app, orgId);
        const fee = await provider(app, orgId, { due_day: null });
        const withCharge = await createBill(app, orgId, fee.id, checking.id);
        const withoutCharge = await createBill(app, orgId, fee.id, checking.id, { description: 'Fine' });

        const response = await send(app, 'post', billPaymentPath(orgId, withCharge.id), ALICE, paid(checking.id)).expect(201);
        await send(app, 'post', billPaymentPath(orgId, withoutCharge.id), ALICE, paid(checking.id, { record_charge: false })).expect(201);

        expect(response.body).toMatchObject({
          kind: 'bill',
          bill: { id: withCharge.id, description: 'IPVA' },
          nominal_date: '2026-01-20',
          effective_date: '2026-01-20',
          status: 'paid',
          default_paying_account: { id: checking.id },
        });
        expect(ledgerOf(repos, fee.id)).toEqual([
          { date: '2026-01-12', amount: 49000n, description: 'IPVA — 2026-01-20' },
          { date: '2026-01-12', amount: -49000n, description: 'IPVA — 2026-01-20' },
          { date: '2026-01-12', amount: 49000n, description: 'Fine — 2026-01-20' },
        ]);
        const shown = await send(app, 'get', `${base(orgId)}/bills/${withCharge.id}.json`, ALICE).expect(200);
        expect(shown.body.payment).toMatchObject({ status: 'paid', amount: '490.00' });
      });

      it('skips without writing transactions; a skipped occurrence is neither open nor overdue', async () => {
        const loan = await debt(app, orgId);

        const response = await pay(app, orgId, loan.id, '2026-01-10', { status: 'skipped' }).expect(201);

        expect(response.body).toMatchObject({ status: 'skipped', payment: { status: 'skipped', paid_on: null, amount: null, paying_account: null } });
        expect(ledgerOf(repos, loan.id)).toEqual([]);
        const overdue = await send(app, 'get', `${base(orgId)}/calendar/overdue.json`, ALICE).expect(200);
        expect(overdue.body.occurrences.map((row: Body) => row.nominal_date)).not.toContain('2026-01-10');
      });

      it('answers 409 when paying twice, writing nothing more', async () => {
        const checking = await regular(app, orgId);
        const loan = await debt(app, orgId);
        await pay(app, orgId, loan.id, '2026-01-10', paid(checking.id)).expect(201);

        const response = await pay(app, orgId, loan.id, '2026-01-10', { status: 'skipped' }).expect(409);

        expect(response.body.error.code).toBe('OCCURRENCE_ALREADY_PAID');
        expect(response.headers['x-cache-invalidate']).toBeUndefined();
        expect(ledgerOf(repos, loan.id)).toHaveLength(1);
        const bill = await createBill(app, orgId, (await provider(app, orgId)).id, checking.id);
        await send(app, 'post', billPaymentPath(orgId, bill.id), ALICE, { status: 'skipped' }).expect(201);
        await send(app, 'post', billPaymentPath(orgId, bill.id), ALICE, { status: 'skipped' }).expect(409);
      });

      it('answers the uniform 404 for dates that are not an occurrence', async () => {
        const loan = await debt(app, orgId);
        const hidden = await debt(app, orgId, { show_in_calendar: false });
        const archived = await debt(app, orgId);
        const unscheduled = await debt(app, orgId, { due_day: null });
        await archive(app, orgId, archived.id);

        for (const [id, date] of [
          [loan.id, '2026-01-11'],
          [loan.id, '2026-01-12'],
          [loan.id, '2025-12-10'],
          [loan.id, '2026-02-30'],
          [loan.id, 'abc'],
          [hidden.id, '2026-01-10'],
          [archived.id, '2026-01-10'],
          [unscheduled.id, '2026-01-10'],
        ] as const) {
          const response = await pay(app, orgId, id, date, { status: 'skipped' }).expect(404);
          expect(response.body).toEqual(NOT_FOUND_BODY);
          expect(response.headers['x-cache-invalidate']).toBeUndefined();
        }
      });

      it.each([
        ['an unknown field', { status: 'skipped', note: 'x' }],
        ['an owner field', { status: 'skipped', user_id: 7 }],
        ['extra fields on a skip', { status: 'skipped', amount: '1.00' }],
        ['a missing status', {}],
        ['an unknown status', { status: 'partial' }],
        ['a paid body without paid_on', { status: 'paid', amount: '1.00', paying_account_id: 1 }],
        ['a paid body without amount', { status: 'paid', paid_on: '2026-01-12', paying_account_id: 1 }],
        ['a paid body without paying_account_id', { status: 'paid', paid_on: '2026-01-12', amount: '1.00' }],
        ['a zero amount', { status: 'paid', paid_on: '2026-01-12', amount: '0', paying_account_id: 1 }],
        ['too many decimals', { status: 'paid', paid_on: '2026-01-12', amount: '1.001', paying_account_id: 1 }],
        ['paid_on after tomorrow', { status: 'paid', paid_on: addDays(todayUtc(new Date()), 2), amount: '1.00', paying_account_id: 1 }],
        ['record_charge on a debt', { status: 'paid', paid_on: '2026-01-12', amount: '1.00', paying_account_id: 1, record_charge: true }],
      ])('answers 400 for %s', async (_label, body) => {
        const loan = await debt(app, orgId);

        await pay(app, orgId, loan.id, '2026-01-10', body).expect(400);
        expect(repos.billPayments.rows.some((row) => row.sourceAccountId === loan.id)).toBe(false);
      });

      it('answers one generic 422 for every invalid paying_account_id, and 422 currency mismatch', async () => {
        const fee = await provider(app, orgId);
        const otherContext = await regular(app, orgId === null ? ALICE_ORG : null);
        const bobs = await regular(app, null, {}, BOB);
        const nonRegular = await debt(app, orgId);
        const archived = await regular(app, orgId);
        await archive(app, orgId, archived.id);

        const bodies = [];
        for (const id of [999999, otherContext.id, bobs.id, nonRegular.id, archived.id]) {
          bodies.push(withoutTimestamp(await payBill(app, orgId, billOf(repos, fee.id), '2026-01-05', paid(id)).expect(422)));
        }
        bodies.forEach((body) => expect(body).toEqual(ACCOUNT_NOT_FOUND));

        const usd = await regular(app, orgId, { currency: 'USD' });
        const mismatch = await payBill(app, orgId, billOf(repos, fee.id), '2026-01-05', paid(usd.id)).expect(422);
        expect(mismatch.body.error).toEqual({ code: 'CURRENCY_MISMATCH', message: 'currency mismatch' });
        expect(repos.billPayments.rows.some((row) => row.sourceAccountId === fee.id)).toBe(false);
      });
    });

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
