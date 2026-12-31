import { describe, expect, it } from '@jest/globals';
import { cardStatementOn, cardStatementsBetween } from '../../src/bank/card-cycle.js';
import type { BillSchedule } from '../../src/bank/occurrence-generator.js';

const TODAY = '2030-01-01';

function schedule(overrides: Partial<BillSchedule> = {}): BillSchedule {
  return {
    frequency: 'monthly',
    dueDay: 20,
    dueMonth: null,
    billsFrom: '2020-01-01',
    showInCalendar: true,
    archived: false,
    ...overrides,
  };
}

function pairs(dueDay: number, closingDay: number, from: string, to: string): string[] {
  return cardStatementsBetween(schedule({ dueDay }), closingDay, from, to, TODAY)
    .map(({ closing, nominal }) => `${closing}>${nominal}`);
}

describe('cardStatementsBetween', () => {
  it('is due in the same month when the due day is after the closing day', () => {
    expect(pairs(20, 15, '2026-01-01', '2026-02-28')).toEqual(['2026-01-15>2026-01-20', '2026-02-15>2026-02-20']);
  });

  it('is due in the following month when the due day precedes the closing day', () => {
    expect(pairs(15, 31, '2026-02-01', '2026-02-28')).toEqual(['2026-01-31>2026-02-15']);
  });

  it('is due strictly after the closing date when both days are equal', () => {
    expect(pairs(10, 10, '2026-02-01', '2026-02-28')).toEqual(['2026-01-10>2026-02-10']);
  });

  it('crosses the year boundary', () => {
    expect(pairs(5, 25, '2027-01-01', '2027-01-31')).toEqual(['2026-12-25>2027-01-05']);
  });

  it('clamps days 29-31 to the month end', () => {
    expect(pairs(10, 31, '2026-05-01', '2026-05-31')).toEqual(['2026-04-30>2026-05-10']);
    expect(pairs(31, 15, '2026-04-01', '2026-04-30')).toEqual(['2026-04-15>2026-04-30']);
    expect(pairs(10, 29, '2026-03-01', '2026-03-31')).toEqual(['2026-02-28>2026-03-10']);
    expect(pairs(10, 30, '2028-03-01', '2028-03-31')).toEqual(['2028-02-29>2028-03-10']);
  });

  it('keeps one statement per due date, the later closing winning', () => {
    expect(pairs(30, 28, '2027-03-01', '2027-03-31')).toEqual(['2027-03-28>2027-03-30']);
  });

  it('keeps the earlier period while the colliding later one has not closed', () => {
    const statements = cardStatementsBetween(schedule({ dueDay: 30 }), 28, '2027-03-01', '2027-03-31', '2027-03-15');

    expect(statements.map(({ closing }) => closing)).toEqual(['2027-02-28']);
  });

  it('shifts only the effective date on weekends and filters on it', () => {
    // 2026-10-31 is a Saturday.
    expect(cardStatementsBetween(schedule({ dueDay: 31 }), 15, '2026-11-01', '2026-11-02', TODAY))
      .toEqual([{ closing: '2026-10-15', nominal: '2026-10-31', effective: '2026-11-02' }]);
    expect(pairs(31, 15, '2026-10-31', '2026-11-01')).toEqual([]);
  });

  it('includes a weekend-shifted due date of the previous closing month', () => {
    // 2026-01-31 is a Saturday, closed in December 2025.
    expect(cardStatementsBetween(schedule({ dueDay: 31 }), 31, '2026-02-02', '2026-02-02', TODAY))
      .toEqual([{ closing: '2025-12-31', nominal: '2026-01-31', effective: '2026-02-02' }]);
  });

  it('generates no statement closing before billsFrom', () => {
    const guarded = schedule({ dueDay: 5, billsFrom: '2026-01-26' });

    expect(cardStatementsBetween(guarded, 25, '2026-01-01', '2026-04-06', TODAY).map(({ closing }) => closing))
      .toEqual(['2026-02-25', '2026-03-25']);
  });

  it('generates a statement only once it has closed', () => {
    const run = (today: string): number => cardStatementsBetween(schedule(), 15, '2026-01-01', '2026-01-31', today).length;

    expect(run('2026-01-15')).toBe(0);
    expect(run('2026-01-16')).toBe(1);
  });

  it.each<[string, Partial<BillSchedule>, number | null]>([
    ['no closing day', {}, null],
    ['no due day', { dueDay: null }, 15],
    ['no billsFrom', { billsFrom: null }, 15],
    ['hidden', { showInCalendar: false }, 15],
    ['archived', { archived: true }, 15],
  ])('generates nothing with %s', (_label, overrides, closingDay) => {
    expect(cardStatementsBetween(schedule(overrides), closingDay, '2026-01-01', '2026-12-31', TODAY)).toEqual([]);
    expect(cardStatementOn(schedule(overrides), closingDay, '2026-01-20')).toBeNull();
  });

  it('generates nothing for an inverted range', () => {
    expect(cardStatementsBetween(schedule(), 15, '2026-02-01', '2026-01-01', TODAY)).toEqual([]);
  });
});

describe('cardStatementOn', () => {
  it('finds the statement by its nominal due date, closed or not', () => {
    expect(cardStatementOn(schedule(), 15, '2035-01-20')).toMatchObject({ closing: '2035-01-15', nominal: '2035-01-20' });
    expect(cardStatementOn(schedule({ dueDay: 5 }), 25, '2027-01-05')).toMatchObject({ closing: '2026-12-25' });
  });

  it('answers null off the schedule or before billsFrom', () => {
    expect(cardStatementOn(schedule(), 15, '2026-01-21')).toBeNull();
    expect(cardStatementOn(schedule({ billsFrom: '2026-01-16' }), 15, '2026-01-20')).toBeNull();
  });

  it('prefers the latest closed period on a shared due date', () => {
    const card = schedule({ dueDay: 30 });

    expect(cardStatementOn(card, 28, '2027-03-30')?.closing).toBe('2027-03-28');
    expect(cardStatementOn(card, 28, '2027-03-30', '2027-03-15')?.closing).toBe('2027-02-28');
    expect(cardStatementOn(card, 28, '2027-03-30', '2027-03-29')?.closing).toBe('2027-03-28');
    expect(cardStatementOn(card, 28, '2027-03-30', '2027-01-01')?.closing).toBe('2027-03-28');
  });
});
