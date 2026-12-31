import { CalendarQuery } from '../../../src/bank/calendar/calendar.query.js';
import { buildAccount, PERSONAL } from '../../support/bank/account.js';
import { bill, cardAccount, debtAccount, providerAccount } from '../../support/bank/calendar/calendar.fixtures.js';

describe('CalendarQuery', () => {
  const setup = () => {
    const accountFind = jest.fn(async () => [debtAccount, providerAccount, buildAccount({ id: 5, type: 'debt' })]);
    const billFind = jest.fn(async () => [
      bill({ id: 21, providerAccountId: 4, kind: 'recurring', dueDate: null, chargeFrequency: 'monthly', dueDay: 5, billsFrom: '2026-01-01', showInCalendar: true }),
      bill({ id: 22, providerAccountId: 4, kind: 'recurring', dueDate: null, chargeFrequency: 'monthly', dueDay: 6, billsFrom: '2026-01-01', showInCalendar: true }),
      bill({ id: 23, providerAccountId: 4, kind: 'recurring', dueDate: null, chargeFrequency: 'monthly', dueDay: null, billsFrom: '2026-01-01', showInCalendar: true }),
      bill({ id: 24, providerAccountId: 4, kind: 'recurring', dueDate: null, chargeFrequency: 'monthly', dueDay: 7, billsFrom: '2026-01-01', showInCalendar: false }),
    ]);
    const paymentFind = jest.fn(async () => []);
    const manager = { getRepository: jest.fn(() => ({ find: jest.fn(async () => []) })) };
    const registry = {
      loadDetails: jest.fn(async () => new Map<number, unknown>([
        [3, { dueDay: 10, billsFrom: '2026-01-01', showInCalendar: true }],
        [4, { dueDay: 5, billsFrom: '2026-01-01', showInCalendar: false }],
      ])),
    };
    const query = new CalendarQuery(
      { find: accountFind, manager } as never,
      { find: billFind } as never,
      { find: paymentFind } as never,
      registry as never,
    );

    return { query, accountFind, billFind, paymentFind };
  };

  it('builds one provider source per active recurring bill, plus the debts', async () => {
    const { query, billFind } = setup();

    const { scheduled } = await query.sources(PERSONAL);

    expect(billFind).toHaveBeenCalledTimes(1);
    expect(scheduled.map(({ account, bill }) => [account.id, bill?.id ?? null])).toEqual([[3, null], [4, 21], [4, 22]]);
  });

  it('keeps only scheduled, shown sources and lists the active providers', async () => {
    const { query, accountFind } = setup();

    const { scheduled, providers } = await query.sources(PERSONAL);

    expect(accountFind).toHaveBeenCalledWith({ where: expect.objectContaining({ userId: 7, archivedAt: expect.anything() }) });
    expect(scheduled.map(({ account }) => account.id)).toEqual([3, 4, 4]);
    expect([...providers.keys()]).toEqual([4]);
  });

  it('skips the bill and payment reads when there is nothing to read', async () => {
    const { query, billFind, paymentFind } = setup();

    await expect(query.bills([], {} as never)).resolves.toEqual([]);
    billFind.mockClear();
    await expect(query.payments([], [], [], {} as never)).resolves.toEqual([]);
    expect(billFind).not.toHaveBeenCalled();
    expect(paymentFind).not.toHaveBeenCalled();
  });

  it('reads derived and one-off payments in one query', async () => {
    const { query, paymentFind } = setup();

    await query.payments([3], [11], [7], 'dates' as never);

    expect(paymentFind).toHaveBeenCalledTimes(1);
    expect(paymentFind).toHaveBeenCalledWith({
      where: [
        expect.objectContaining({ dueDate: 'dates', providerBillId: expect.anything() }),
        expect.objectContaining({ providerBillId: expect.anything(), dueDate: 'dates' }),
        expect.objectContaining({ billId: expect.anything() }),
      ],
    });
  });

  it('loads debt and card details in one call and keeps only cards with a cycle', async () => {
    const accounts = [debtAccount, cardAccount, buildAccount({ id: 6, type: 'credit_card' }), buildAccount({ id: 7, type: 'credit_card' })];
    const loadDetails = jest.fn(async () => new Map<number, unknown>([
      [3, { dueDay: 10, billsFrom: '2026-01-01', showInCalendar: true }],
      [5, { closingDay: 5, dueDay: 15, billsFrom: '2026-01-01', showInCalendar: true }],
      [6, { closingDay: null, dueDay: null, billsFrom: null, showInCalendar: true }],
      [7, { closingDay: 5, dueDay: 15, billsFrom: '2026-01-01', showInCalendar: false }],
    ]));
    const query = new CalendarQuery(
      { find: jest.fn(async () => accounts), manager: {} } as never,
      { find: jest.fn() } as never,
      { find: jest.fn() } as never,
      { loadDetails } as never,
    );

    const { scheduled } = await query.sources(PERSONAL);

    expect(loadDetails).toHaveBeenCalledTimes(1);
    expect(loadDetails).toHaveBeenCalledWith(accounts, expect.anything());
    expect(scheduled.map(({ kind, account, closingDay }) => [kind, account.id, closingDay])).toEqual([['debt', 3, null], ['credit_card', 5, 5]]);
  });
});
