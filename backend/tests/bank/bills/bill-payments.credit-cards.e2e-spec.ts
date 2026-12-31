import type { INestApplication } from '@nestjs/common';
import { todayUtc } from '../../../src/bank/ledger-date.js';
import { addDays } from '../../../src/bank/occurrence-generator.js';
import { OrgRole } from '../../../src/core/owner/org-role.js';
import { ACCOUNT_NOT_FOUND, type Body, CONTEXTS, uniqueName } from '../../support/bank/bank-e2e.js';
import {
  archive,
  calendarRow,
  card,
  debt,
  history,
  occurrencePath,
  paid,
  pay,
  provider,
  regular,
  spend,
  unarchive,
  undo,
} from '../../support/bank/bills/bill-payments.fixtures.js';
import { ledgerOf } from '../../support/bank/bills/bill-payments.repo-queries.js';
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
} from '../../support/bank/build-bank-test-app.js';
import type { InMemoryBankRepos } from '../../support/bank/in-memory/in-memory-bank-repos.js';
import { reconciliationClient } from '../../support/bank/reconciliations/reconciliation-e2e.js';

jest.mock('../../../src/bank/transactions/ledger.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-ledger.query.js'));
jest.mock('../../../src/bank/accounts/account-balances.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-ledger.query.js'));
jest.mock('../../../src/bank/bills/card-statement-balances.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-card-statement-balances.query.js'));
jest.mock('../../../src/bank/provider-bills/provider-bills-summary.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-provider-bills-summary.query.js'));
jest.mock('../../../src/bank/accountant/accountant-charges.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-accountant-charges.query.js'));
jest.mock('../../../src/bank/reconciliations/reconciliation.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-reconciliation.query.js'));
jest.mock('../../../src/bank/transfers/transfer-counterpart.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-transfer-counterpart.query.js'));

// Pay, skip, undo and history of credit-card statements. The card closes on the 5th and is due on
// the 15th, so January's statement is keyed `2026-01-15`.

const DUE = '2026-01-15';

describe('bill payments - credit cards (e2e)', () => {
  let app: INestApplication;
  let repos: InMemoryBankRepos;
  let seedMembership: (userId: string, orgId: number, role: OrgRole) => void;

  beforeAll(async () => {
    ({ app, repos, seedMembership } = await buildBankTestApp());
  }, 30_000);

  afterAll(async () => {
    await app.close();
  });

  const rowsOf = (accountId: number) => repos.billPayments.rows.filter((row) => row.sourceAccountId === accountId);

  describe.each(CONTEXTS)('in the %s context', (_context, orgId) => {
    // A card owing 100.00 on January's statement, and a paying account.
    async function owing() {
      const checking = await regular(app, orgId);
      const visa = await card(app, orgId);
      await spend(app, orgId, visa.id, '2026-01-02', '-100.00');

      return { checking, visa };
    }

    it('writes the linked pair and no charge, keeping the amount expected before the payment', async () => {
      const { checking, visa } = await owing();

      const response = await pay(app, orgId, visa.id, DUE, paid(checking.id, { amount: '100.00' })).expect(201);

      expect(response.body).toMatchObject({
        kind: 'credit_card',
        source_account: { id: visa.id, name: visa.name, type: 'credit_card' },
        bill: null,
        source_bill: null,
        nominal_date: DUE,
        expected_amount: '100.00',
        status: 'paid',
        payment: { amount: '100.00', paying_account: { id: checking.id, name: checking.name } },
      });
      const description = `${visa.name} — ${DUE}`;
      expect(ledgerOf(repos, visa.id).filter((row) => row.date === '2026-01-12')).toEqual([{ date: '2026-01-12', amount: 10000n, description }]);
      expect(ledgerOf(repos, checking.id)).toEqual([{ date: '2026-01-12', amount: -10000n, description }]);
      const [row] = rowsOf(visa.id);
      expect(row).toMatchObject({ billId: null, providerBillId: null, chargeTransactionId: null });
      expect(repos.transactions.rows.find(({ id }) => id === row.paymentTransactionId)?.transferId)
        .toBe(repos.transactions.rows.find(({ id }) => id === row.withdrawalTransactionId)?.transferId);
      expect(await calendarRow(app, orgId, visa.id)).toMatchObject({ status: 'paid', expected_amount: '100.00' });
    });

    it('skips writing only the row, and accepts an amount other than the expected one', async () => {
      const { checking, visa } = await owing();
      const transactions = repos.transactions.rows.length;

      await pay(app, orgId, visa.id, DUE, { status: 'skipped' }).expect(201);
      expect(repos.transactions.rows).toHaveLength(transactions);
      await undo(app, orgId, visa.id, DUE).expect(204);

      const response = await pay(app, orgId, visa.id, DUE, paid(checking.id, { amount: '40.00' })).expect(201);

      expect(response.body).toMatchObject({ expected_amount: '100.00', status: 'paid', payment: { amount: '40.00' } });
    });

    it('rejects record_charge with 400', async () => {
      const { checking, visa } = await owing();

      for (const body of [paid(checking.id, { record_charge: false }), { status: 'skipped', record_charge: true }]) {
        expect((await pay(app, orgId, visa.id, DUE, body).expect(400)).body.error.code).toBe('VALIDATION_FAILED');
      }

      expect(rowsOf(visa.id)).toEqual([]);
    });

    it('answers 409 to a duplicate, also when the payment empties the closing balance (early paid_on)', async () => {
      const { checking, visa } = await owing();
      const early = paid(checking.id, { paid_on: '2026-01-03', amount: '100.00' });
      await pay(app, orgId, visa.id, DUE, early).expect(201);

      const calendar = await calendarRow(app, orgId, visa.id);
      const duplicate = await pay(app, orgId, visa.id, DUE, early).expect(409);

      expect(calendar).toMatchObject({ status: 'paid', expected_amount: null });
      expect(duplicate.body.error.code).toBe('OCCURRENCE_ALREADY_PAID');
      expect(rowsOf(visa.id)).toHaveLength(1);
      expect(ledgerOf(repos, checking.id)).toHaveLength(1);
    });

    it('answers 409 and leaves no partial ledger when a concurrent pay wins', async () => {
      const { checking, visa } = await owing();
      beforeNextTransaction(app, () => pay(app, orgId, visa.id, DUE, { status: 'skipped' }).expect(201));

      await pay(app, orgId, visa.id, DUE, paid(checking.id)).expect(409);

      expect(rowsOf(visa.id)).toHaveLength(1);
    });

    it('answers 422 for a paying account that does not qualify', async () => {
      const { visa } = await owing();
      const archived = await regular(app, orgId);
      await archive(app, orgId, archived.id);
      const foreign = await regular(app, null, {}, BOB);
      const loan = await debt(app, orgId);

      for (const payingId of [archived.id, foreign.id, loan.id, visa.id, 999999]) {
        expect((await pay(app, orgId, visa.id, DUE, paid(payingId)).expect(422)).body).toMatchObject(ACCOUNT_NOT_FOUND);
      }

      const dollars = await regular(app, orgId, { currency: 'USD' });
      expect((await pay(app, orgId, visa.id, DUE, paid(dollars.id)).expect(422)).body.error.code).toBe('CURRENCY_MISMATCH');
      expect(rowsOf(visa.id)).toEqual([]);
    });

    it('answers the uniform 404 for dates that are not payable and for other accounts', async () => {
      const { checking, visa } = await owing();
      const bare = await card(app, orgId, { closing_day: null, due_day: null });
      const hidden = await card(app, orgId, { show_in_calendar: false });
      const empty = await card(app, orgId);
      const future = addDays(todayUtc(new Date()), 62).slice(0, 8) + '15';
      const body = paid(checking.id);
      const cases: Array<[number, string]> = [
        [visa.id, '2026-01-16'], [visa.id, '2025-12-15'], [visa.id, 'abc'], [visa.id, future],
        [bare.id, DUE], [hidden.id, DUE], [empty.id, DUE], [checking.id, DUE], [999999, DUE],
      ];

      for (const [accountId, date] of cases) {
        expect((await pay(app, orgId, accountId, date, body).expect(404)).body).toEqual(NOT_FOUND_BODY);
      }

      const foreign = await send(app, 'post', occurrencePath(null, visa.id, DUE), BOB, body).expect(404);
      expect(withoutTimestamp(foreign)).toMatchObject({ statusCode: 404 });
      expect((await history(app, orgId, checking.id).expect(404)).body).toEqual(NOT_FOUND_BODY);
      const fee = await provider(app, orgId);
      expect((await history(app, orgId, fee.id).expect(404)).body).toEqual(NOT_FOUND_BODY);
    });

    it('undoes the pair, also once off schedule, and keeps the history', async () => {
      const { checking, visa } = await owing();
      await pay(app, orgId, visa.id, DUE, paid(checking.id)).expect(201);
      await send(app, 'patch', `${base(orgId)}/accounts/${visa.id}.json`, ALICE, { credit_card: { due_day: 20 } }).expect(200);

      const listed = (await history(app, orgId, visa.id).expect(200)).body.payments as Body[];

      expect(listed).toEqual([expect.objectContaining({ due_date: DUE, status: 'paid', off_schedule: true, bill: null, source_bill: null })]);
      await undo(app, orgId, visa.id, DUE).expect(204);
      expect(rowsOf(visa.id)).toEqual([]);
      expect(ledgerOf(repos, checking.id)).toEqual([]);
      expect(ledgerOf(repos, visa.id)).toHaveLength(1);
      await undo(app, orgId, visa.id, DUE).expect(404);
    });

    it('refuses to undo a cleared pair', async () => {
      const { checking, visa } = await owing();
      await pay(app, orgId, visa.id, DUE, paid(checking.id)).expect(201);
      const [row] = rowsOf(visa.id);
      const client = reconciliationClient(app, orgId);
      const statement = await client.open(checking.id, '2026-01-31', '-490.00');
      await client.ticks(checking.id, statement, { tick: [row.withdrawalTransactionId as number] }).expect(200);
      await client.finish(checking.id, statement).expect(200);

      const response = await undo(app, orgId, visa.id, DUE).expect(409);

      expect(response.body.error.code).toBe('TRANSACTION_CLEARED');
      expect(rowsOf(visa.id)).toHaveLength(1);
      expect(ledgerOf(repos, visa.id)).toHaveLength(2);
    });

    it('applies the archived lock rules and keeps the history readable', async () => {
      const { checking, visa } = await owing();
      await spend(app, orgId, visa.id, '2026-02-02', '-20.00');
      await pay(app, orgId, visa.id, DUE, paid(checking.id)).expect(201);
      await pay(app, orgId, visa.id, '2026-02-15', { status: 'skipped' });
      await archive(app, orgId, visa.id);

      await pay(app, orgId, visa.id, '2026-03-15', { status: 'skipped' }).expect(404);
      expect((await undo(app, orgId, visa.id, DUE).expect(409)).body.error.code).toBe('ACCOUNT_ARCHIVED');
      expect((await history(app, orgId, visa.id).expect(200)).body.payments[0]).toMatchObject({ off_schedule: false });
      await unarchive(app, orgId, visa.id);
      await undo(app, orgId, visa.id, DUE).expect(204);
    });

    it('accepts no card of another owner as a paying or source account', async () => {
      const name = uniqueName('Other');
      const otherContext = orgId === null ? ALICE_ORG : null;
      const elsewhere = await regular(app, otherContext, { name });
      const { visa } = await owing();

      await pay(app, orgId, visa.id, DUE, paid(elsewhere.id)).expect(422);
      await send(app, 'get', `${base(otherContext)}/accounts/${visa.id}/bill-payments.json`, ALICE).expect(404);
    });
  });

  it('lets an organization user pay and only an admin undo', async () => {
    const checking = await regular(app, ALICE_ORG);
    const visa = await card(app, ALICE_ORG);
    await spend(app, ALICE_ORG, visa.id, '2026-01-02', '-100.00');
    const member = '21';
    seedMembership(member, ALICE_ORG, OrgRole.USER);

    await pay(app, ALICE_ORG, visa.id, DUE, paid(checking.id), member).expect(201);
    await undo(app, ALICE_ORG, visa.id, DUE, member).expect(403);
    seedMembership(member, ALICE_ORG, OrgRole.ADMIN);
    await undo(app, ALICE_ORG, visa.id, DUE, member).expect(204);
  });
});
