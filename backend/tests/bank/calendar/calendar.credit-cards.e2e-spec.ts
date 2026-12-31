import type { INestApplication } from '@nestjs/common';
import { todayUtc } from '../../../src/bank/ledger-date.js';
import { addDays } from '../../../src/bank/occurrence-generator.js';
import { type Body, CONTEXTS } from '../../support/bank/bank-e2e.js';
import { ALICE, base, buildBankTestApp, send } from '../../support/bank/build-bank-test-app.js';
import { calendarE2e, clearRepos } from '../../support/bank/calendar/calendar-e2e.js';
import type { InMemoryBankRepos } from '../../support/bank/in-memory/in-memory-bank-repos.js';
import { CardStatementBalancesQuery } from '../../support/bank/in-memory/in-memory-card-statement-balances.query.js';

jest.mock('../../../src/bank/transactions/ledger.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-ledger.query.js'));
jest.mock('../../../src/bank/accounts/account-balances.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-ledger.query.js'));
jest.mock('../../../src/bank/bills/card-statement-balances.query.js', () => jest.requireActual('../../support/bank/in-memory/in-memory-card-statement-balances.query.js'));

// Credit-card statements on the Calendar routes: closing-date amounts, derived in memory.

const QUARTER = 'from=2026-01-01&to=2026-03-31';

describe('calendar: credit cards (e2e)', () => {
  let app: INestApplication;
  let repos: InMemoryBankRepos;
  const { card, debt, spend, calendar, overdue, addPayment, archive } = calendarE2e(() => ({ app, repos }));

  beforeAll(async () => {
    ({ app, repos } = await buildBankTestApp());
  }, 30_000);

  beforeEach(() => clearRepos(repos));

  afterAll(async () => {
    await app.close();
  });

  const rows = async (orgId: number | null, query = QUARTER): Promise<Body[]> =>
    (await calendar(orgId, query).expect(200)).body.occurrences as Body[];
  const amounts = (list: Body[]) => list.map((row) => [row.nominal_date, row.expected_amount]);

  describe.each(CONTEXTS)('in the %s context', (_context, orgId) => {
    it('derives each statement from the balance at its closing date', async () => {
      const visa = await card(orgId);
      await spend(orgId, visa.id, '2026-01-02', '-100.00');
      await spend(orgId, visa.id, '2026-01-06', '-50.00');
      await spend(orgId, visa.id, '2026-02-10', '150.00');
      await spend(orgId, visa.id, '2026-03-01', '-10.00');

      const response = await calendar(orgId, QUARTER).expect(200);

      expect(response.body.occurrences).toEqual([
        {
          kind: 'credit_card',
          source_account: { id: visa.id, name: visa.name, type: 'credit_card' },
          bill: null,
          source_bill: null,
          nominal_date: '2026-01-15',
          effective_date: '2026-01-15',
          expected_amount: '100.00',
          currency: 'BRL',
          status: 'overdue',
          payment: null,
          default_paying_account: null,
        },
        expect.objectContaining({ nominal_date: '2026-02-15', effective_date: '2026-02-16', expected_amount: '150.00' }),
        expect.objectContaining({ nominal_date: '2026-03-15', effective_date: '2026-03-16', expected_amount: '10.00' }),
      ]);
      expect(response.body.totals).toEqual([{ currency: 'BRL', expected: '260.00', paid: '0.00', open: '260.00' }]);
      expect(repos.bills.rows).toEqual([]);
      expect(repos.billPayments.rows).toEqual([]);
    });

    it('produces nothing for a zero or credit balance, nor for an empty ledger', async () => {
      const empty = await card(orgId);
      const credit = await card(orgId);
      await spend(orgId, credit.id, '2026-01-02', '-30.00');
      await spend(orgId, credit.id, '2026-01-03', '30.00');
      await spend(orgId, credit.id, '2026-02-03', '5.00');

      expect(empty.id).not.toBe(credit.id);
      expect(await rows(orgId)).toEqual([]);
    });

    it('keeps a paid statement even when the balance no longer owes anything', async () => {
      const visa = await card(orgId);
      await spend(orgId, visa.id, '2026-01-02', '-100.00');
      await spend(orgId, visa.id, '2026-01-04', '100.00');
      await addPayment({ sourceAccountId: visa.id, dueDate: '2026-01-15', amount: 10000n });

      const response = await calendar(orgId, QUARTER).expect(200);

      expect(response.body.occurrences).toEqual([expect.objectContaining({ nominal_date: '2026-01-15', status: 'paid', expected_amount: null })]);
      expect(response.body.totals).toEqual([{ currency: 'BRL', expected: '0.00', paid: '100.00', open: '0.00' }]);
    });

    it('lists no statement before its cycle closes', async () => {
      const today = todayUtc(new Date());
      const visa = await card(orgId);
      await spend(orgId, visa.id, '2026-01-02', '-100.00');

      const ahead = await rows(orgId, `from=${addDays(today, 40)}&to=${addDays(today, 200)}`);

      expect(ahead).toEqual([]);
    });

    it('lists unpaid past statements as overdue, next to debts, with one balances query', async () => {
      const visa = await card(orgId);
      await card(orgId);
      await debt(orgId, { due_day: 20 });
      await spend(orgId, visa.id, '2026-01-02', '-100.00');
      await addPayment({ sourceAccountId: visa.id, dueDate: '2026-01-15', amount: 10000n });
      const calls = CardStatementBalancesQuery.groupedCalls;

      const list = (await overdue(orgId).expect(200)).body.occurrences as Body[];
      const cards = list.filter((row) => row.kind === 'credit_card');

      expect(CardStatementBalancesQuery.groupedCalls).toBe(calls + 1);
      expect(cards.length).toBeGreaterThan(0);
      cards.forEach((row) => expect(row).toMatchObject({ status: 'overdue', expected_amount: '100.00' }));
      expect(amounts(cards)).not.toContainEqual(['2026-01-15', '100.00']);
      expect(list.some((row) => row.kind === 'debt')).toBe(true);
    });

    it('hides cards that are archived, hidden or without a cycle', async () => {
      const archived = await card(orgId);
      const hidden = await card(orgId, { show_in_calendar: false });
      const bare = await card(orgId, { closing_day: null, due_day: null });
      for (const account of [archived, hidden, bare]) {
        await spend(orgId, account.id, '2026-01-02', '-100.00');
      }
      await archive(orgId, archived.id);

      expect(await rows(orgId)).toEqual([]);
      expect((await overdue(orgId).expect(200)).body.occurrences).toEqual([]);

      await send(app, 'post', `${base(orgId)}/accounts/${archived.id}/unarchive.json`, ALICE).expect(200);

      expect(amounts(await rows(orgId))).toHaveLength(3);
    });

    it('totals each currency apart', async () => {
      const brl = await card(orgId);
      const usd = await card(orgId, {}, { currency: 'USD' });
      await spend(orgId, brl.id, '2026-01-02', '-100.00');
      await spend(orgId, usd.id, '2026-01-02', '-7.00');

      const response = await calendar(orgId, 'from=2026-01-01&to=2026-01-31').expect(200);

      expect(response.body.totals).toEqual([
        { currency: 'BRL', expected: '100.00', paid: '0.00', open: '100.00' },
        { currency: 'USD', expected: '7.00', paid: '0.00', open: '7.00' },
      ]);
    });
  });
});
