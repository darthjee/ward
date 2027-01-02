import { buildHistorySeries, type DateTotals } from '../../../src/bank/history/history-series.js';
import { modifiedDietz, type ReturnPeriod } from '../../../src/bank/history/modified-dietz.js';

const totals = (date: string, total: bigint, externalFlow = 0n): DateTotals => ({ date, total, externalFlow });

function run(rows: DateTotals[], from: string, to: string) {
  const series = buildHistorySeries({ openingBalance: 0n, from, to, totals: rows });

  return { ...series, ...modifiedDietz({ from, to, ...series }) };
}

// Two days with no flows: the denominator is `beginning * 2`.
const held = (beginningBalance: bigint, gain: bigint): ReturnPeriod =>
  ({ from: '2026-01-01', to: '2026-01-02', beginningBalance, gain, flows: [] });

describe('modifiedDietz', () => {
  it('matches the application-then-yield example', () => {
    const rows = [totals('2026-01-01', 100000n, 100000n), totals('2026-01-31', 1000n)];

    expect(run(rows, '2026-01-01', '2026-01-31')).toMatchObject(
      { beginningBalance: 0n, endingBalance: 101000n, netCashFlow: 100000n, gain: 1000n, percentage: '1.00', reason: null },
    );
  });

  it('matches the mid-period application example', () => {
    const rows = [totals('2026-01-01', 100000n, 100000n), totals('2026-02-15', 50000n, 50000n), totals('2026-02-20', 2500n)];

    expect(run(rows, '2026-02-01', '2026-02-28')).toMatchObject(
      { beginningBalance: 100000n, endingBalance: 152500n, netCashFlow: 50000n, gain: 2500n, percentage: '2.00' },
    );
  });

  it('matches the held-balance example', () => {
    expect(modifiedDietz(held(800n, 1n)).percentage).toBe('0.13');
  });

  it('weighs a withdrawal on the first day fully and on the last day by one day', () => {
    const base = totals('2026-01-01', 100000n, 100000n);
    const first = run([base, totals('2026-01-02', -50000n, -50000n), totals('2026-01-03', 1000n)], '2026-01-02', '2026-01-11');
    const last = run([base, totals('2026-01-03', 1000n), totals('2026-01-11', -50000n, -50000n)], '2026-01-02', '2026-01-11');

    expect(first.percentage).toBe('2.00');
    expect(last.percentage).toBe('1.05');
  });

  it.each([
    [800n, 1n, '0.13'],
    [800n, -1n, '-0.13'],
    [20000n, 1n, '0.01'],
    [20000n, -1n, '-0.01'],
    [30000n, -1n, '0.00'],
    [300n, -100n, '-33.33'],
    [100n, 250n, '250.00'],
    [100n, 0n, '0.00'],
    [10n ** 20n, 10n ** 18n + 10n ** 16n / 2n, '1.01'],
  ])('rounds half away from zero: balance %s, gain %s is %s', (balance, gain, percentage) => {
    expect(modifiedDietz(held(balance, gain))).toEqual({ percentage, reason: null });
  });

  it('is before_opening_date for an empty range', () => {
    expect(modifiedDietz(null)).toEqual({ percentage: null, reason: 'before_opening_date' });
  });

  it('is zero_length_period before the denominator is looked at', () => {
    expect(modifiedDietz({ ...held(0n, 5n), to: '2026-01-01' })).toEqual({ percentage: null, reason: 'zero_length_period' });
  });

  it.each([0n, -100n])('is non_positive_denominator for a balance of %s', (balance) => {
    expect(modifiedDietz(held(balance, 5n))).toEqual({ percentage: null, reason: 'non_positive_denominator' });
  });

  it('is non_positive_denominator when a withdrawal outweighs the beginning balance', () => {
    const flows = [{ date: '2026-01-01', amount: -200n }];

    expect(modifiedDietz({ ...held(100n, 5n), flows }).reason).toBe('non_positive_denominator');
  });
});
