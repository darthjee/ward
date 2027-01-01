import {
  canSkipNext, canUnskip, utcToday,
} from '../../../../../../../../assets/js/components/resources/bank/transfer_schedules/common/scheduleDates.js';

const NOW = new Date('2027-01-01T23:30:00Z');

describe('scheduleDates', () => {
  it('reads today in UTC', () => {
    expect(utcToday(NOW)).toBe('2027-01-01');
    expect(utcToday(new Date('2027-01-02T00:30:00Z'))).toBe('2027-01-02');
  });

  it('allows Skip next up to 366 days ahead', () => {
    expect(canSkipNext({ nominal_date: '2028-01-02' }, NOW)).toBeTrue();
    expect(canSkipNext({ nominal_date: '2028-01-03' }, NOW)).toBeFalse();
    expect(canSkipNext(null, NOW)).toBeFalse();
  });

  it('allows Unskip for skipped occurrences of today or later', () => {
    expect(canUnskip({ state: 'skipped', nominal_date: '2027-01-01' }, NOW)).toBeTrue();
    expect(canUnskip({ state: 'skipped', nominal_date: '2026-12-31' }, NOW)).toBeFalse();
    expect(canUnskip({ state: 'failed', nominal_date: '2027-02-01' }, NOW)).toBeFalse();
  });
});
