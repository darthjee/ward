import { billSourceOf, billSourceOfProviderBill } from '../../src/bank/bills/bill-schedule.js';
import { billInput, buildOccurrence, compareOccurrences, derivedInput, type OccurrenceView } from '../../src/bank/occurrence-response.js';
import { buildAccount } from '../support/bank/account.js';
import { bill, debtSource, payment, providerAccount, TODAY } from '../support/bank/calendar/calendar.fixtures.js';

describe('billSourceOf', () => {
  it('reads the debt schedule, instalment amount and default paying account', () => {
    expect(debtSource).toMatchObject({
      kind: 'debt',
      expected: 50000n,
      defaultPayingAccount: { id: 9, name: 'Checking' },
      schedule: { frequency: 'monthly', dueDay: 10, billsFrom: '2026-01-01', showInCalendar: true, archived: false },
    });
  });

  it('falls back to defaults without a details row and flags archived accounts', () => {
    expect(billSourceOf(buildAccount({ type: 'debt', archivedAt: new Date() }), undefined).schedule).toEqual({
      frequency: 'monthly',
      dueDay: null,
      dueMonth: null,
      billsFrom: null,
      showInCalendar: true,
      archived: true,
    });
  });
});

describe('buildOccurrence', () => {
  const refs = new Map([[9, { id: 9, name: 'Checking' }]]);

  it('derives open / overdue from the effective date against today', () => {
    const dueToday = buildOccurrence(derivedInput(debtSource, { nominal: '2026-06-13', effective: '2026-06-15' }, undefined), refs, TODAY);
    const before = buildOccurrence(derivedInput(debtSource, { nominal: '2026-06-10', effective: '2026-06-14' }, undefined), refs, TODAY);

    expect(dueToday.response.status).toBe('open');
    expect(before.response.status).toBe('overdue');
  });

  it('takes paid / skipped from the payment row', () => {
    const paid = buildOccurrence(derivedInput(debtSource, { nominal: '2026-06-10', effective: '2026-06-10' }, payment()), refs, TODAY);
    const skipped = buildOccurrence(
      derivedInput(debtSource, { nominal: '2026-06-10', effective: '2026-06-10' }, payment({ status: 'skipped', amount: null, paidOn: null, payingAccountId: null })),
      refs,
      TODAY,
    );

    expect(paid.response).toMatchObject({
      status: 'paid',
      payment: { id: 1, status: 'paid', paid_on: '2026-06-10', amount: '490.00', paying_account: { id: 9, name: 'Checking' } },
    });
    expect(paid.paid).toBe(49000n);
    expect(skipped.response).toMatchObject({ status: 'skipped', payment: { amount: null, paying_account: null } });
    expect(skipped.paid).toBeNull();
  });

  it('builds a one-off bill with no shift and its own default paying account', () => {
    const occurrence = buildOccurrence(billInput(bill({ payingAccountId: 9 }), providerAccount, undefined, refs), refs, TODAY);

    expect(occurrence.response).toEqual({
      kind: 'bill',
      source_account: { id: 4, name: 'Fee', type: 'provider_expense' },
      bill: { id: 7, description: 'Repair' },
      source_bill: { id: 7, description: 'Repair' },
      nominal_date: '2026-06-20',
      effective_date: '2026-06-20',
      expected_amount: '10.00',
      currency: 'BRL',
      status: 'open',
      payment: null,
      default_paying_account: { id: 9, name: 'Checking' },
    });
  });

  it('answers a null paying account once it was deleted', () => {
    const occurrence = buildOccurrence(derivedInput(debtSource, { nominal: '2026-06-10', effective: '2026-06-10' }, payment({ payingAccountId: 99 })), refs, TODAY);

    expect(occurrence.response.payment?.paying_account).toBeNull();
  });
});

describe('compareOccurrences', () => {
  const entry = (effective: string, kind: string, sourceId: number, billId: number | null, sourceBillId: number | null = null) =>
    ({ response: {
      effective_date: effective,
      kind,
      source_account: { id: sourceId },
      bill: billId === null ? null : { id: billId },
      source_bill: sourceBillId === null ? null : { id: sourceBillId },
    } }) as unknown as OccurrenceView;

  it('breaks ties between two bills of one provider by source bill id', () => {
    const rows = [entry('2026-01-12', 'provider_bill', 4, null, 22), entry('2026-01-12', 'provider_bill', 4, null, 21)];

    expect(rows.sort(compareOccurrences).map(({ response }) => response.source_bill?.id)).toEqual([21, 22]);
  });

  it('sorts by effective date, then kind, source account id and bill id', () => {
    const rows = [
      entry('2026-01-12', 'provider_bill', 1, null),
      entry('2026-01-12', 'debt', 5, null),
      entry('2026-01-12', 'debt', 2, null),
      entry('2026-01-12', 'bill', 1, 9),
      entry('2026-01-12', 'bill', 1, 3),
      entry('2026-01-11', 'provider_bill', 9, null),
    ];

    expect(rows.sort(compareOccurrences).map(({ response }) => [response.kind, response.source_account.id, response.bill?.id ?? null]))
      .toEqual([['provider_bill', 9, null], ['bill', 1, 3], ['bill', 1, 9], ['debt', 2, null], ['debt', 5, null], ['provider_bill', 1, null]]);
  });
});

describe('source_bill', () => {
  const recurring = bill({ id: 21, kind: 'recurring', dueDate: null, description: 'Plan', notes: 'secret', chargeFrequency: 'monthly', dueDay: 5, billsFrom: '2026-01-01' });
  const providerSource = billSourceOfProviderBill(recurring, providerAccount, null);
  const refs = new Map();

  it('names the recurring bill, the one-off bill, and is null for debts', () => {
    const nominal = { nominal: '2026-06-05', effective: '2026-06-05' };

    expect(buildOccurrence(derivedInput(providerSource, nominal, undefined), refs, TODAY).response.source_bill).toEqual({ id: 21, description: 'Plan' });
    expect(buildOccurrence(billInput(bill(), providerAccount, undefined, refs), refs, TODAY).response.source_bill).toEqual({ id: 7, description: 'Repair' });
    expect(buildOccurrence(derivedInput(debtSource, nominal, undefined), refs, TODAY).response.source_bill).toBeNull();
    expect(JSON.stringify(buildOccurrence(derivedInput(providerSource, nominal, undefined), refs, TODAY).response)).not.toContain('secret');
  });
});
