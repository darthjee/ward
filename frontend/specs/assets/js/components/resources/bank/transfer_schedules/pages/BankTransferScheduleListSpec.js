import React from 'react';
import BankTransferScheduleList from '../../../../../../../../assets/js/components/resources/bank/transfer_schedules/pages/BankTransferScheduleList.jsx';
import BankTransferScheduleListHelper from '../../../../../../../../assets/js/components/resources/bank/transfer_schedules/pages/helpers/BankTransferScheduleListHelper.jsx';
import {
  DEFAULT_OWNER_CONTEXT, OwnerContext,
} from '../../../../../../../../assets/js/components/common/ownerContext/hooks/useOwnerContext.js';
import { renderedOutput } from '../../../../../../../support/renderedOutput.js';

const ORG = { kind: 'organization', orgId: 5 };

function inContext(context = DEFAULT_OWNER_CONTEXT.context, role = 'owner') {
  return React.createElement(
    OwnerContext.Provider,
    { value: { ...DEFAULT_OWNER_CONTEXT, context, userId: 1, role } },
    React.createElement(BankTransferScheduleList),
  );
}

describe('BankTransferScheduleList', () => {
  it('renders the loading state with the create button', () => {
    const page = renderedOutput(inContext());

    expect(page.containsElement('h1', 'Scheduled transfers')).toBeTrue();
    expect(page.contains('Loading')).toBeTrue();
    expect(page.containsAttribute('href', '#/bank/transfer-schedules/new')).toBeTrue();
  });

  it('passes the list state to the helper', () => {
    spyOn(BankTransferScheduleListHelper, 'render').and.returnValue(React.createElement('div'));
    renderedOutput(inContext(ORG, 'user'));

    expect(BankTransferScheduleListHelper.render.calls.mostRecent().args[0]).toEqual({
      context: ORG, page: 1, data: null, error: null, canWrite: true,
    });
  });
});
