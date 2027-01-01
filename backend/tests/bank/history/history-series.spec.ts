import { buildHistorySeries, type DateTotals } from '../../../src/bank/history/history-series.js';

const totals = (date: string, total: bigint, externalFlow = 0n): DateTotals => ({ date, total, externalFlow });
const series = (rows: DateTotals[], from = '2026-01-01', to = '2026-01-31', openingBalance = 0n) =>
  buildHistorySeries({ openingBalance, from, to, totals: rows });
const points = (result: ReturnType<typeof series>) => result.points.map(({ date, balance }) => [date, balance]);

describe('buildHistorySeries', () => {
  it('starts at zero on the opening date and collapses the boundary points with its rows', () => {
    const result = series([totals('2026-01-01', 100000n, 100000n), totals('2026-01-31', 1000n)]);

    expect(result).toMatchObject({ beginningBalance: 0n, endingBalance: 101000n, netCashFlow: 100000n, gain: 1000n });
    expect(points(result)).toEqual([['2026-01-01', 100000n], ['2026-01-31', 101000n]]);
  });

  it('carries earlier rows into the boundary points and leaves later ones out', () => {
    const rows = [totals('2026-01-05', 500n, 500n), totals('2026-01-15', -200n, -200n), totals('2026-02-10', 999n, 999n)];

    const result = series(rows, '2026-01-10', '2026-01-31');

    expect(result).toMatchObject({ beginningBalance: 500n, endingBalance: 300n, netCashFlow: -200n, gain: 0n });
    expect(points(result)).toEqual([['2026-01-10', 500n], ['2026-01-15', 300n], ['2026-01-31', 300n]]);
    expect(result.flows).toEqual([{ date: '2026-01-15', amount: -200n }]);
  });

  it('keeps the point of a date netting to zero', () => {
    expect(points(series([totals('2026-01-15', 0n, 100n)]))).toEqual(
      [['2026-01-01', 0n], ['2026-01-15', 0n], ['2026-01-31', 0n]],
    );
  });

  it('gives one point when from equals to', () => {
    expect(points(series([totals('2026-01-10', 7n)], '2026-01-10', '2026-01-10'))).toEqual([['2026-01-10', 7n]]);
  });

  it('gives the boundary points with balance 0 for an account without rows', () => {
    const result = series([]);

    expect(points(result)).toEqual([['2026-01-01', 0n], ['2026-01-31', 0n]]);
    expect(result).toMatchObject({ beginningBalance: 0n, endingBalance: 0n, netCashFlow: 0n, gain: 0n, flows: [] });
  });

  it('counts the opening balance and handles negative balances', () => {
    const result = series([totals('2026-01-10', -500n, -500n)], '2026-01-01', '2026-01-31', 200n);

    expect(result).toMatchObject({ beginningBalance: 200n, endingBalance: -300n, netCashFlow: -500n, gain: 0n });
  });

  it('keeps large amounts exact', () => {
    const large = 10n ** 20n + 1n;

    expect(series([totals('2026-01-02', large), totals('2026-01-03', large)]).endingBalance).toBe(large * 2n);
  });
});
