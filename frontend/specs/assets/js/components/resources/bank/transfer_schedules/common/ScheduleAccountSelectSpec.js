import React from 'react';
import ScheduleAccountSelect from '../../../../../../../../assets/js/components/resources/bank/transfer_schedules/common/ScheduleAccountSelect.jsx';
import { renderedOutput } from '../../../../../../../support/renderedOutput.js';

describe('ScheduleAccountSelect', () => {
  const props = {
    name: 'source_account_id',
    label: 'From',
    options: { groups: [{ label: 'Debts', options: [['2', 'Loan']] }], extra: [['9', 'Card (unavailable)']], placeholder: 'Choose' },
    onChange: Function.prototype,
  };

  function render(fieldErrors) {
    return renderedOutput(React.createElement(ScheduleAccountSelect, {
      ...props, state: { fields: { source_account_id: '2' }, fieldErrors, idPrefix: 'x-' },
    }));
  }

  it('lists the placeholder, the extra and the grouped options', () => {
    expect(render({}).containsInOrder('Choose', 'Card (unavailable)', 'label="Debts"', 'Loan')).toBeTrue();
    expect(render({}).contains('is-invalid')).toBeFalse();
  });

  it('shows the field error', () => {
    expect(render({ source_account_id: 'Choose an account.' }).containsElement('div', 'Choose an account.')).toBeTrue();
  });
});
