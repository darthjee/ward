import { calendarTotals, overdueTotals } from '../../../src/bank/calendar/calendar-totals.js';
import type { OccurrenceView } from '../../../src/bank/occurrence-response.js';

const view = (currency: string, status: string, expected: bigint | null, paid: bigint | null = null): OccurrenceView =>
  ({ response: { currency, status }, expected, paid }) as unknown as OccurrenceView;

describe('calendar totals', () => {
  it('sums expected, paid and open per currency, skipping null expected amounts and skipped occurrences', () => {
    const views = [
      view('BRL', 'open', 1000n),
      view('BRL', 'overdue', 500n),
      view('BRL', 'paid', 700n, 650n),
      view('BRL', 'skipped', 300n),
      view('BRL', 'open', null),
      view('BRL', 'paid', null, 100n),
      view('JPY', 'open', 50n),
    ];

    expect(calendarTotals(views)).toEqual([
      { currency: 'BRL', expected: '25.00', paid: '7.50', open: '15.00' },
      { currency: 'JPY', expected: '50', paid: '0', open: '50' },
    ]);
    expect(overdueTotals(views)).toEqual([{ currency: 'BRL', open: '15.00' }, { currency: 'JPY', open: '50' }]);
  });

  it('answers [] for no occurrences', () => {
    expect(calendarTotals([])).toEqual([]);
    expect(overdueTotals([])).toEqual([]);
  });
});
