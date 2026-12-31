import React from 'react';
import LedgerFilterBar from '../../../../../../../../assets/js/components/resources/bank/common/detail/LedgerFilterBar.jsx';
import { renderedOutput } from '../../../../../../../support/renderedOutput.js';

function render(filters) {
  return renderedOutput(React.createElement(LedgerFilterBar, { filters, onChange: () => undefined }));
}

describe('LedgerFilterBar', () => {
  it('renders the labelled inputs without clear controls when nothing is set', () => {
    const bar = render();

    expect(bar.containsInOrder(
      'for="ledger-filter-q"', 'Search', 'type="search"', 'maxLength="255"',
      'for="ledger-filter-date_from"', 'From', 'type="date"',
      'for="ledger-filter-date_to"', 'To', 'type="date"',
    )).toBeTrue();
    expect(bar.contains('Clear')).toBeFalse();
  });

  it('shows the values, with a clear control each and Clear filters', () => {
    const bar = render({ q: 'rent', dateFrom: '2026-01-01', dateTo: '2026-01-31' });

    expect(bar.containsInOrder(
      'value="rent"', 'Clear search', 'value="2026-01-01"', 'Clear from date',
      'value="2026-01-31"', 'Clear to date', 'Clear filters',
    )).toBeTrue();
  });

  it('offers to clear only the active value', () => {
    const bar = render({ q: '', dateFrom: '2026-01-01', dateTo: '' });

    expect(bar.contains('Clear from date')).toBeTrue();
    expect(bar.contains('Clear filters')).toBeTrue();
    expect(bar.contains('Clear search')).toBeFalse();
    expect(bar.contains('Clear to date')).toBeFalse();
  });
});
