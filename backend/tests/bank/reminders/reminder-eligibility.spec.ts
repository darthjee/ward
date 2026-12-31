import { eligibleOccurrences, reminderRange } from '../../../src/bank/reminders/reminder-eligibility.js';
import { occurrence, TODAY } from '../../support/bank/reminders/reminder-setup.js';

describe('reminder eligibility', () => {
  it.each([
    [3, '2026-03-05', '2026-03-06', '2026-03-07'],
    [7, '2026-03-09', '2026-03-10', '2026-03-11'],
    [14, '2026-03-16', '2026-03-17', '2026-03-18'],
  ])('judges a %i day window on the nominal date', (leadDays, last, after, to) => {
    const dates = ['2026-03-01', TODAY, last, after];
    const eligible = eligibleOccurrences(dates.map((date) => occurrence({ nominal_date: date })), TODAY, leadDays);

    expect(eligible.map(({ nominalDate }) => nominalDate)).toEqual([TODAY, last]);
    expect(reminderRange(TODAY, leadDays)).toEqual({ from: TODAY, to });
  });

  it('ignores the weekend shift of the effective date', () => {
    // 2026-03-07 is a Saturday, effective Monday the 9th.
    const weekend = occurrence({ nominal_date: '2026-03-07', effective_date: '2026-03-09' });

    expect(eligibleOccurrences([weekend], '2026-03-04', 3)).toHaveLength(1);
    expect(eligibleOccurrences([weekend], '2026-03-03', 3)).toHaveLength(0);
    expect(eligibleOccurrences([weekend], '2026-03-08', 3)).toHaveLength(0);
  });

  it.each(['paid', 'skipped', 'overdue'] as const)('excludes a %s occurrence', (status) => {
    expect(eligibleOccurrences([occurrence({ status })], TODAY, 3)).toEqual([]);
  });

  it('excludes card statements', () => {
    expect(eligibleOccurrences([occurrence({ kind: 'credit_card' })], TODAY, 3)).toEqual([]);
  });

  it('identifies a debt with bill id 0 and names it after the account', () => {
    expect(eligibleOccurrences([occurrence({ expected_amount: null })], TODAY, 3)).toEqual([{
      kind: 'debt', sourceAccountId: 1, sourceBillId: 0, nominalDate: TODAY,
      billName: 'Loan', providerName: 'Loan', amount: null, currency: 'BRL',
    }]);
  });

  it.each(['provider_bill', 'bill'] as const)('identifies a %s by its source bill', (kind) => {
    const source = occurrence({
      kind,
      source_account: { id: 4, name: 'Acme', type: 'provider_expense' },
      source_bill: { id: 9, description: 'Internet' },
    });

    expect(eligibleOccurrences([source], TODAY, 3)[0]).toMatchObject({
      sourceAccountId: 4, sourceBillId: 9, billName: 'Internet', providerName: 'Acme',
    });
  });
});
