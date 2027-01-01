import {
  billScheduleOf,
  dueOccurrence,
  floorOf,
  nextOccurrence,
  periodKeyOf,
  skippableOccurrence,
  type RecordedPeriod,
  type RecurringFields,
} from '../../../src/bank/transfer-schedules/schedule-recurrence.js';

const schedule = (fields: Partial<RecurringFields> = {}): RecurringFields => ({
  frequency: 'monthly',
  dueDay: 10,
  dueMonth: null,
  startsOn: '2026-01-01',
  endsOn: null,
  eligibleFrom: '2026-01-01',
  status: 'active',
  ...fields,
});
const row = (periodKey: string, fields: Partial<RecordedPeriod> = {}): RecordedPeriod => ({
  periodKey,
  state: 'generated',
  attemptCount: 0,
  failedOn: null,
  ...fields,
});
const on = (nominal: string, effective = nominal) => ({ nominal, effective });

describe('schedule recurrence', () => {
  it('takes the floor from the later of starts_on and eligible_from', () => {
    expect(floorOf(schedule({ startsOn: '2026-03-01' }))).toBe('2026-03-01');
    expect(floorOf(schedule({ eligibleFrom: '2026-04-01' }))).toBe('2026-04-01');
    expect(billScheduleOf(schedule({ eligibleFrom: '2026-04-01' }))).toEqual({
      frequency: 'monthly', dueDay: 10, dueMonth: null, billsFrom: '2026-04-01', showInCalendar: true, archived: false,
    });
  });

  it('keys periods by month or year', () => {
    expect(periodKeyOf('monthly', '2026-03-10')).toBe('2026-03');
    expect(periodKeyOf('yearly', '2026-03-10')).toBe('2026');
  });

  describe('nextOccurrence', () => {
    it.each([
      ['day 31 in a 30 day month', 31, '2026-04-05', on('2026-04-30')],
      ['day 30 in February', 30, '2026-02-05', on('2026-02-28', '2026-03-02')],
      ['day 29 in a leap February', 29, '2028-02-05', on('2028-02-29')],
    ])('clamps %s', (_case, dueDay, today, expected) => {
      expect(nextOccurrence(schedule({ dueDay }), [], today)).toEqual(expected);
    });

    it('clamps 29 February of a yearly schedule', () => {
      const yearly = schedule({ frequency: 'yearly', dueDay: 29, dueMonth: 2 });

      expect(nextOccurrence(yearly, [], '2027-01-01')).toEqual(on('2027-02-28', '2027-03-01'));
      expect(nextOccurrence(yearly, [], '2028-01-01')).toEqual(on('2028-02-29'));
    });

    it('shifts a weekend date across a month end and a year end', () => {
      expect(nextOccurrence(schedule({ dueDay: 31 }), [], '2026-10-20')).toEqual(on('2026-10-31', '2026-11-02'));
      expect(nextOccurrence(schedule({ dueDay: 31 }), [], '2027-12-20')).toEqual(on('2027-12-31'));
      expect(nextOccurrence(schedule({ dueDay: 30 }), [], '2028-12-20')).toEqual(on('2028-12-30', '2029-01-01'));
    });

    it.each([
      ['2026-03-10', on('2026-03-10')],
      ['2026-03-13', on('2026-03-10')],
      ['2026-03-14', on('2026-04-10')],
    ])('keeps the late window on %s', (today, expected) => {
      expect(nextOccurrence(schedule(), [], today)).toEqual(expected);
    });

    it('starts on the first nominal date on or after the floor', () => {
      expect(nextOccurrence(schedule({ eligibleFrom: '2026-03-11' }), [], '2026-03-11')).toEqual(on('2026-04-10'));
      expect(nextOccurrence(schedule({ startsOn: '2027-06-01' }), [], '2026-03-11')).toEqual(on('2027-06-10', '2027-06-10'));
    });

    it('includes ends_on and is null past it', () => {
      expect(nextOccurrence(schedule({ endsOn: '2026-03-10' }), [], '2026-03-01')).toEqual(on('2026-03-10'));
      expect(nextOccurrence(schedule({ endsOn: '2026-03-09' }), [], '2026-03-01')).toBeNull();
    });

    it.each(['paused', 'stopped'] as const)('is null when %s', (status) => {
      expect(nextOccurrence(schedule({ status }), [], '2026-03-01')).toBeNull();
    });

    it('passes over closed periods, future skips included', () => {
      const rows = [row('2026-03'), row('2026-04', { state: 'skipped' }), row('2026-05', { state: 'suppressed' })];

      expect(nextOccurrence(schedule(), rows, '2026-03-01')).toEqual(on('2026-06-10'));
    });

    it('holds a failed period only once the attempts are used up', () => {
      const failed = (attemptCount: number) => [row('2026-03', { state: 'failed', attemptCount, failedOn: '2026-03-10' })];

      expect(nextOccurrence(schedule(), failed(2), '2026-03-10')).toEqual(on('2026-03-10'));
      expect(nextOccurrence(schedule(), failed(3), '2026-03-10')).toEqual(on('2026-04-10'));
    });

    it('is null, without looping, at the end of the calendar', () => {
      expect(nextOccurrence(schedule({ startsOn: '9999-12-01' }), [], '2026-03-01')).toBeNull();
      expect(nextOccurrence(schedule({ startsOn: '9998-12-20' }), [], '2026-03-01')).toBeNull();
    });
  });

  describe('dueOccurrence', () => {
    it.each([
      ['2026-03-09', null],
      ['2026-03-10', on('2026-03-10')],
      ['2026-03-13', on('2026-03-10')],
      ['2026-03-14', null],
    ])('on %s', (today, expected) => {
      expect(dueOccurrence(schedule(), [], today)).toEqual(expected);
    });

    it('never dates a pair in the future', () => {
      expect(dueOccurrence(schedule({ dueDay: 31 }), [], '2026-11-01')).toBeNull();
      expect(dueOccurrence(schedule({ dueDay: 31 }), [], '2026-11-02')).toEqual(on('2026-10-31', '2026-11-02'));
    });

    it('generates nothing earlier than a creation or resume inside the window', () => {
      expect(dueOccurrence(schedule({ eligibleFrom: '2026-03-11' }), [], '2026-03-11')).toBeNull();
    });

    it('is null when not active, past ends_on or in a closed period', () => {
      expect(dueOccurrence(schedule({ status: 'paused' }), [], '2026-03-10')).toBeNull();
      expect(dueOccurrence(schedule({ endsOn: '2026-03-09' }), [], '2026-03-10')).toBeNull();
      expect(dueOccurrence(schedule(), [row('2026-03')], '2026-03-10')).toBeNull();
    });

    it('retries a failed period on a later day, fewer than 3 times', () => {
      const failed = (attemptCount: number, failedOn: string) => [row('2026-03', { state: 'failed', attemptCount, failedOn })];

      expect(dueOccurrence(schedule(), failed(1, '2026-03-10'), '2026-03-10')).toBeNull();
      expect(dueOccurrence(schedule(), failed(1, '2026-03-10'), '2026-03-11')).toEqual(on('2026-03-10'));
      expect(dueOccurrence(schedule(), failed(3, '2026-03-10'), '2026-03-11')).toBeNull();
    });
  });

  describe('skippableOccurrence', () => {
    const today = '2026-03-13';

    it('accepts a nominal date inside the window and ahead', () => {
      expect(skippableOccurrence(schedule(), '2026-03-10', today)).toEqual(on('2026-03-10'));
      expect(skippableOccurrence(schedule({ status: 'paused' }), '2027-03-10', today)).toEqual(on('2027-03-10'));
    });

    it.each([
      ['not a nominal date', '2026-03-11', {}],
      ['before the floor', '2026-03-10', { eligibleFrom: '2026-03-11' }],
      ['past ends_on', '2026-04-10', { endsOn: '2026-04-09' }],
      ['older than the window', '2026-02-10', {}],
      ['more than 366 days ahead', '2027-04-10', {}],
    ])('refuses a date %s', (_case, nominal, fields) => {
      expect(skippableOccurrence(schedule(fields), nominal, today)).toBeNull();
    });
  });
});
