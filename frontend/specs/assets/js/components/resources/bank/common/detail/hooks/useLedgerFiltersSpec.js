import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import useLedgerFilters from '../../../../../../../../../assets/js/components/resources/bank/common/detail/hooks/useLedgerFilters.js';

const FILTERS = { q: 'rent', dateFrom: '2026-01-01', dateTo: '' };

describe('useLedgerFilters', () => {
  let onChange;
  let result;

  beforeEach(() => {
    onChange = jasmine.createSpy('onChange');
    const Probe = () => {
      result = useLedgerFilters(FILTERS, onChange);
      return null;
    };

    renderToStaticMarkup(React.createElement(Probe));
  });

  it('starts the drafts from the hash filters', () => {
    expect(result.drafts).toEqual(FILTERS);
  });

  it('applies a date change at once', () => {
    result.changeDate('dateTo', '2026-01-31');

    expect(onChange).toHaveBeenCalledWith({ ...FILTERS, dateTo: '2026-01-31' });
  });

  it('clears one filter at once', () => {
    result.clear('q');

    expect(onChange).toHaveBeenCalledWith({ ...FILTERS, q: '' });
  });

  it('clears every filter at once', () => {
    result.clearAll();

    expect(onChange).toHaveBeenCalledWith({ q: '', dateFrom: '', dateTo: '' });
  });

  it('does not apply text before the pause', () => {
    jasmine.clock().install();
    result.changeText('gas');

    expect(onChange).not.toHaveBeenCalled();

    jasmine.clock().tick(300);
    jasmine.clock().uninstall();

    expect(onChange).toHaveBeenCalledWith({ ...FILTERS, q: 'gas' });
  });
});
