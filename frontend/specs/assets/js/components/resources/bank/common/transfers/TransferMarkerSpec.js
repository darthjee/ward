import React from 'react';
import TransferMarker from '../../../../../../../../assets/js/components/resources/bank/common/transfers/TransferMarker.jsx';
import linkedRow from '../../../../../../../support/linkedRow.js';
import { renderedOutput } from '../../../../../../../support/renderedOutput.js';

function render(transaction, context = { kind: 'personal' }) {
  return renderedOutput(React.createElement(TransferMarker, { transaction, context }));
}

describe('TransferMarker', () => {
  it('names the counterpart in a light badge', () => {
    const marker = render(linkedRow());

    expect(marker.contains('badge text-bg-light ms-2')).toBeTrue();
    expect(marker.containsElement('a', '⇄ Savings')).toBeTrue();
  });

  [
    ['regular', '/bank/accounts'],
    ['debt', '/bank/debts'],
    ['investment', '/bank/investments'],
    ['provider_expense', '/bank/providers'],
  ].forEach(([type, base]) => {
    it(`links to the page of a ${type} counterpart`, () => {
      expect(render(linkedRow({ account_type: type })).containsAttribute('href', `#${base}/2?page=1`)).toBeTrue();
    });
  });

  it('links within the organization context', () => {
    const marker = render(linkedRow(), { kind: 'organization', orgId: 5 });

    expect(marker.containsAttribute('href', '#/orgs/5/bank/accounts/2?page=1')).toBeTrue();
  });

  [['unknown', 'other'], ['missing', undefined]].forEach(([label, type]) => {
    it(`shows plain text for an ${label} type`, () => {
      const marker = render(linkedRow({ account_type: type }));

      expect(marker.contains('⇄ Savings')).toBeTrue();
      expect(marker.containsTag('a')).toBeFalse();
    });
  });

  it('flags an archived counterpart, keeping the link', () => {
    const marker = render(linkedRow({ account_archived: true }));

    expect(marker.containsInOrder('⇄ Savings', 'text-muted', '(archived)')).toBeTrue();
    expect(marker.containsTag('a')).toBeTrue();
  });

  it('has no suffix for an active counterpart', () => {
    expect(render(linkedRow()).contains('(archived)')).toBeFalse();
  });

  it('adds the Scheduled badge to a generated pair', () => {
    const marker = render(linkedRow({}, {}, { schedule_id: 4 }));

    expect(marker.containsInOrder('⇄ Savings', 'href="#/bank/transfer-schedules/4"', 'Scheduled')).toBeTrue();
  });

  it('has no Scheduled badge without a schedule_id', () => {
    expect(render(linkedRow()).contains('Scheduled')).toBeFalse();
  });

  it('renders nothing for an unlinked row', () => {
    expect(render({ id: 1, transfer: null }).isEmpty()).toBeTrue();
  });

  it('renders nothing without a transfer field', () => {
    expect(render({ id: 1 }).isEmpty()).toBeTrue();
  });
});
