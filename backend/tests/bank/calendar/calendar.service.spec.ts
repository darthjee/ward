import { billSourceOfProviderBill } from '../../../src/bank/bills/bill-schedule.js';
import { CalendarService } from '../../../src/bank/calendar/calendar.service.js';
import { PERSONAL } from '../../support/bank/account.js';
import { bill, cardAccount, cardSource, debtSource, payment, providerAccount } from '../../support/bank/calendar/calendar.fixtures.js';

describe('CalendarService', () => {
  const provSource = (id: number) => billSourceOfProviderBill(
    bill({ id, kind: 'recurring', dueDate: null, description: `Bill ${id}`, chargeFrequency: 'monthly', dueDay: 5, billsFrom: '2026-01-01' }),
    providerAccount,
    null,
  );

  it('keeps two bills of one provider distinct and matches payments per bill; ignores orphans', async () => {
    const query = {
      sources: jest.fn(async () => ({ scheduled: [provSource(21), provSource(22)], providers: new Map([[4, providerAccount]]) })),
      bills: jest.fn(async () => []),
      payments: jest.fn(async () => [
        payment({ id: 1, sourceAccountId: 4, providerBillId: 21, dueDate: '2026-06-05' }),
        payment({ id: 2, sourceAccountId: 4, providerBillId: null, dueDate: '2026-06-05' }),
      ]),
      refs: jest.fn(async () => new Map()),
    };
    const service = new CalendarService(query as never, {} as never);

    const { occurrences } = await service.calendar(PERSONAL, { from: '2026-06-01', to: '2026-06-30' });

    expect(occurrences.map(({ source_bill: sourceBill, status }) => [sourceBill?.id, status === 'paid'])).toEqual([[21, true], [22, false]]);
    expect(query.payments).toHaveBeenCalledWith([], [21, 22], [], expect.anything());
  });

  it('answers 400 over the 1000 occurrence cap', async () => {
    const query = {
      sources: jest.fn(async () => ({ scheduled: Array.from({ length: 100 }, (_, index) => provSource(index + 1)), providers: new Map([[4, providerAccount]]) })),
      bills: jest.fn(async () => []),
      payments: jest.fn(async () => []),
      refs: jest.fn(async () => new Map()),
    };
    const service = new CalendarService(query as never, {} as never);

    await expect(service.calendar(PERSONAL, { from: '2026-01-01', to: '2026-12-31' })).rejects.toMatchObject({ status: 400 });
    expect(query.payments).not.toHaveBeenCalled();
  });

  it('cuts overdue to the cap', async () => {
    const query = {
      sources: jest.fn(async () => ({ scheduled: Array.from({ length: 150 }, (_, index) => provSource(index + 1)), providers: new Map() })),
      bills: jest.fn(async () => []),
      payments: jest.fn(async () => []),
      refs: jest.fn(async () => new Map()),
    };
    const service = new CalendarService(query as never, {} as never);

    const result = await service.overdue(PERSONAL);

    expect(result.occurrences).toHaveLength(1000);
  });

  it('builds the overdue list from past occurrences only', async () => {
    const query = {
      sources: jest.fn(async () => ({ scheduled: [debtSource], providers: new Map() })),
      bills: jest.fn(async () => []),
      payments: jest.fn(async () => [payment({ dueDate: '2026-01-10' })]),
      refs: jest.fn(async () => new Map()),
    };
    const service = new CalendarService(query as never, {} as never);

    const result = await service.overdue(PERSONAL);

    expect(result.occurrences.length).toBeGreaterThan(0);
    expect(result.occurrences.every(({ status }) => status === 'overdue')).toBe(true);
    expect(result.occurrences.map(({ nominal_date: nominal }) => nominal)).not.toContain('2026-01-10');
  });

  describe('card statements', () => {
    const setup = (totals: Array<{ date: string; total: bigint }>, payments: unknown[] = []) => {
      const query = {
        sources: jest.fn(async () => ({ scheduled: [cardSource], providers: new Map() })),
        bills: jest.fn(async () => []),
        payments: jest.fn(async () => payments),
        refs: jest.fn(async () => new Map()),
      };
      const balances = { dailyTotals: jest.fn(async () => new Map([[cardAccount.id, totals]])) };

      return { query, balances, service: new CalendarService(query as never, balances as never) };
    };
    const range = { from: '2026-01-01', to: '2026-03-31' };

    it('prices every statement with one balances query and drops the ones owing nothing', async () => {
      const { service, balances, query } = setup([{ date: '2026-02-01', total: -1500n }, { date: '2026-03-01', total: 1500n }]);

      const { occurrences } = await service.calendar(PERSONAL, range);

      expect(occurrences).toEqual([expect.objectContaining({
        kind: 'credit_card', nominal_date: '2026-02-15', effective_date: '2026-02-16', expected_amount: '15.00',
        source_bill: null, bill: null,
      })]);
      expect(balances.dailyTotals).toHaveBeenCalledTimes(1);
      expect(balances.dailyTotals).toHaveBeenCalledWith([cardAccount], '2026-03-05');
      expect(query.payments).toHaveBeenCalledWith([cardAccount.id], [], [], expect.anything());
    });

    it('keeps a paid statement that no longer owes anything, without an amount', async () => {
      const { service } = setup([], [payment({ sourceAccountId: cardAccount.id, dueDate: '2026-02-15' })]);

      const { occurrences } = await service.calendar(PERSONAL, range);

      expect(occurrences.map(({ nominal_date: nominal, status, expected_amount: expected }) => [nominal, status, expected]))
        .toEqual([['2026-02-15', 'paid', null]]);
    });
  });
});
