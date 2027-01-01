import React from 'react';
import BankTransferScheduleDetail from '../../../../../../../../assets/js/components/resources/bank/transfer_schedules/pages/BankTransferScheduleDetail.jsx';
import { renderedOutput } from '../../../../../../../support/renderedOutput.js';

describe('BankTransferScheduleDetail', () => {
  it('renders the loading state', () => {
    expect(renderedOutput(React.createElement(BankTransferScheduleDetail)).contains('Loading')).toBeTrue();
  });
});
