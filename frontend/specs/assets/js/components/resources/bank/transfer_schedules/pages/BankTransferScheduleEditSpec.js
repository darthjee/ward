import React from 'react';
import BankTransferScheduleEdit from '../../../../../../../../assets/js/components/resources/bank/transfer_schedules/pages/BankTransferScheduleEdit.jsx';
import {
  DEFAULT_OWNER_CONTEXT, OwnerContext,
} from '../../../../../../../../assets/js/components/common/ownerContext/hooks/useOwnerContext.js';
import { renderedOutput } from '../../../../../../../support/renderedOutput.js';

function render(role) {
  return renderedOutput(React.createElement(
    OwnerContext.Provider,
    { value: { ...DEFAULT_OWNER_CONTEXT, context: { kind: 'organization', orgId: 5 }, userId: 1, role } },
    React.createElement(BankTransferScheduleEdit),
  ));
}

describe('BankTransferScheduleEdit', () => {
  it('shows loading to a user', () => {
    expect(render('user').contains('Loading')).toBeTrue();
  });

  it('shows the permission message to a member', () => {
    expect(render('member').contains('have permission')).toBeTrue();
  });
});
