import React from 'react';
import BillSourceMarker from '../../../../../../../../assets/js/components/resources/bank/common/detail/BillSourceMarker.jsx';
import DisplayLocale from '../../../../../../../../assets/js/utils/locale/DisplayLocale.js';
import { renderedOutput } from '../../../../../../../support/renderedOutput.js';

const BILL = {
  kind: 'provider_bill', id: 31, description: 'Internet', due_date: '2026-11-08',
};

function render(transaction, context = { kind: 'personal' }) {
  return renderedOutput(React.createElement(BillSourceMarker, { transaction, context }));
}

describe('BillSourceMarker', () => {
  beforeEach(() => DisplayLocale.set('pt-BR'));

  afterEach(() => DisplayLocale.set(null));

  [
    ['provider_bill', '/bank/bills/31/history'],
    ['bill', '/bank/bills/31/history'],
    ['debt', '/bank/debts/31'],
  ].forEach(([kind, path]) => {
    it(`links a ${kind} source to its Personal page`, () => {
      const marker = render({ bill: { ...BILL, kind } });

      expect(marker.containsAttribute('href', `#${path}`)).toBeTrue();
      expect(marker.containsElement('a', 'Bill: Internet · 08/11/2026')).toBeTrue();
    });

    it(`links a ${kind} source within the organization context`, () => {
      const marker = render({ bill: { ...BILL, kind } }, { kind: 'organization', orgId: 5 });

      expect(marker.containsAttribute('href', `#/orgs/5${path}`)).toBeTrue();
    });
  });

  it('formats the due date in the display locale', () => {
    DisplayLocale.set('en-US');

    expect(render({ bill: BILL }).contains('Bill: Internet · 11/8/2026')).toBeTrue();
  });

  it('renders the description as escaped text', () => {
    const marker = render({ bill: { ...BILL, description: '<b>Net</b>' } });

    expect(marker.containsTag('b')).toBeFalse();
    expect(marker.contains('&lt;b&gt;Net&lt;/b&gt;')).toBeTrue();
  });

  it('lets a long label wrap', () => {
    expect(render({ bill: BILL }).contains('text-wrap')).toBeTrue();
  });

  [
    ['a null bill', { bill: null }],
    ['no bill field', {}],
    ['an unknown kind', { bill: { ...BILL, kind: 'other' } }],
    ['a missing kind', { bill: { ...BILL, kind: undefined } }],
  ].forEach(([label, transaction]) => {
    it(`renders nothing with ${label}`, () => {
      expect(render(transaction).isEmpty()).toBeTrue();
    });
  });
});
