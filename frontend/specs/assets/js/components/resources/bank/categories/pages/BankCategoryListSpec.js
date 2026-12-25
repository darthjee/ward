import React from 'react';
import BankCategoryList from '../../../../../../../../assets/js/components/resources/bank/categories/pages/BankCategoryList.jsx';
import BankCategoryListHelper from '../../../../../../../../assets/js/components/resources/bank/categories/pages/helpers/BankCategoryListHelper.jsx';
import {
  DEFAULT_OWNER_CONTEXT, OwnerContext,
} from '../../../../../../../../assets/js/components/common/ownerContext/hooks/useOwnerContext.js';
import { renderedOutput } from '../../../../../../../support/renderedOutput.js';

const ORG = { kind: 'organization', orgId: 5 };

function inContext(context = DEFAULT_OWNER_CONTEXT.context, role = 'owner') {
  return React.createElement(
    OwnerContext.Provider,
    { value: { ...DEFAULT_OWNER_CONTEXT, context, userId: 1, role } },
    React.createElement(BankCategoryList),
  );
}

describe('BankCategoryList', () => {
  it('renders the loading state in Personal', () => {
    const page = renderedOutput(inContext());

    expect(page.containsElement('h1', 'Categories')).toBeTrue();
    expect(page.contains('Loading')).toBeTrue();
    expect(page.containsAttribute('href', '#/bank/categories/new')).toBeTrue();
  });

  it('hides the create link from a user member', () => {
    expect(renderedOutput(inContext(ORG, 'user')).contains('New category')).toBeFalse();
  });

  it('passes the list state to the helper', () => {
    spyOn(BankCategoryListHelper, 'render').and.returnValue(React.createElement('div'));
    renderedOutput(inContext(ORG, 'admin'));

    expect(BankCategoryListHelper.render.calls.mostRecent().args[0]).toEqual({
      categories: null,
      loadError: null,
      actionError: null,
      archived: false,
      context: ORG,
      canManageAccounts: true,
      canDelete: true,
      pending: false,
      confirm: null,
    });
  });
});
