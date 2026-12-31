import { ledgerFilterParams } from '../../../../../assets/js/client/bank/ledgerFilterParams.js';

describe('ledgerFilterParams', () => {
  it('maps the filters to the query parameter names', () => {
    expect(ledgerFilterParams({ q: 'rent', dateFrom: '2026-01-01', dateTo: '2026-01-31' }))
      .toEqual({ q: 'rent', date_from: '2026-01-01', date_to: '2026-01-31' });
  });

  it('trims q and keeps the dates verbatim', () => {
    expect(ledgerFilterParams({ q: '  a  b  ', dateFrom: 'not-a-date' }))
      .toEqual({ q: 'a  b', date_from: 'not-a-date' });
  });

  it('omits blank, whitespace and missing values', () => {
    expect(ledgerFilterParams({ q: '   ', dateFrom: '', dateTo: '  ' })).toEqual({});
    expect(ledgerFilterParams({ q: null })).toEqual({});
    expect(ledgerFilterParams()).toEqual({});
  });
});
