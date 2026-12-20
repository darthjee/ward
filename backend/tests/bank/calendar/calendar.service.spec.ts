import { billSourceOfProviderBill } from '../../../src/bank/bills/bill-schedule.js';
import { CalendarService } from '../../../src/bank/calendar/calendar.service.js';
import { PERSONAL } from '../../support/bank/account.js';
import { bill, debtSource, payment, providerAccount } from '../../support/bank/calendar/calendar.fixtures.js';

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
    const service = new CalendarService(query as never);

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
    const service = new CalendarService(query as never);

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
    const service = new CalendarService(query as never);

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
    const service = new CalendarService(query as never);

    const result = await service.overdue(PERSONAL);

    expect(result.occurrences.length).toBeGreaterThan(0);
    expect(result.occurrences.every(({ status }) => status === 'overdue')).toBe(true);
    expect(result.occurrences.map(({ nominal_date: nominal }) => nominal)).not.toContain('2026-01-10');
  });
});
