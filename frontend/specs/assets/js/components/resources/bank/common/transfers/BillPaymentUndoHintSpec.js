import React from 'react';
import BillPaymentUndoHint from '../../../../../../../../assets/js/components/resources/bank/common/transfers/BillPaymentUndoHint.jsx';
import linkedRow from '../../../../../../../support/linkedRow.js';
import { renderedOutput } from '../../../../../../../support/renderedOutput.js';

function render(transaction) {
  return renderedOutput(React.createElement(BillPaymentUndoHint, { transaction }));
}

describe('BillPaymentUndoHint', () => {
  it('tells to undo the payment from the bill on a bill-pair row', () => {
    expect(render(linkedRow({}, { payment_generated: true })).contains('Undo the payment from the bill')).toBeTrue();
  });

  [
    ['a manual transfer row', linkedRow()],
    ['a charge row', { id: 1, payment_generated: true, transfer: null }],
    ['an ordinary row', { id: 1, payment_generated: false }],
  ].forEach(([label, row]) => {
    it(`renders nothing for ${label}`, () => {
      expect(render(row).isEmpty()).toBeTrue();
    });
  });
});
