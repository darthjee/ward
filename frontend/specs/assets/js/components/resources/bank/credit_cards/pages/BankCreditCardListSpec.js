import React from 'react';
import BankCreditCardList from '../../../../../../../../assets/js/components/resources/bank/credit_cards/pages/BankCreditCardList.jsx';
import BankCreditCardListHelper from '../../../../../../../../assets/js/components/resources/bank/credit_cards/pages/helpers/BankCreditCardListHelper.jsx';
import {
  DEFAULT_OWNER_CONTEXT,
  OwnerContext,
} from '../../../../../../../../assets/js/components/common/ownerContext/hooks/useOwnerContext.js';
import { renderedOutput } from '../../../../../../../support/renderedOutput.js';
import { installFakeWindow, uninstallFakeWindow } from '../../../../../../../support/fakeWindow.js';

const ORG = { kind: 'organization', orgId: 5 };

function inContext(context = DEFAULT_OWNER_CONTEXT.context, role = 'owner') {
  return () => React.createElement(
    OwnerContext.Provider,
    { value: { ...DEFAULT_OWNER_CONTEXT, context, userId: 1, role } },
    React.createElement(BankCreditCardList),
  );
}

function capture(Page) {
  let captured;

  spyOn(BankCreditCardListHelper, 'render').and.callFake((state, handlers) => {
    captured = { state, handlers };
    return React.createElement('div');
  });
  renderedOutput(React.createElement(Page));

  return captured;
}

describe('BankCreditCardList', () => {
  afterEach(() => {
    uninstallFakeWindow();
  });

  it('renders the loading state in Personal', () => {
    const page = renderedOutput(React.createElement(inContext()));

    expect(page.containsElement('h1', 'Credit cards')).toBeTrue();
    expect(page.contains('Loading')).toBeTrue();
    expect(page.containsAttribute('href', '#/bank/credit-cards/new')).toBeTrue();
  });

  it('hides the create link for a user member', () => {
    const page = renderedOutput(React.createElement(inContext(ORG, 'user')));

    expect(page.containsAttribute('href', '#/orgs/5/bank/credit-cards/new')).toBeFalse();
  });

  it('grants the manage-accounts permission to an admin', () => {
    expect(capture(inContext(ORG, 'admin')).state.canManageAccounts).toBeTrue();
  });

  it('denies the manage-accounts permission to a user', () => {
    expect(capture(inContext(ORG, 'user')).state.canManageAccounts).toBeFalse();
  });

  it('renders under an organization with org links', () => {
    const page = renderedOutput(React.createElement(inContext(ORG)));

    expect(page.containsAttribute('href', '#/orgs/5/bank/credit-cards/new')).toBeTrue();
  });

  it('reads ?archived=true from the hash', () => {
    installFakeWindow({ location: { hash: '#/orgs/5/bank/credit-cards?archived=true' } });

    expect(capture(inContext(ORG)).state).toEqual({
      accounts: null, error: null, archived: true, context: ORG, canManageAccounts: true,
    });
  });

  it('wires Retry and dismiss', () => {
    const { handlers } = capture(inContext());

    expect(() => handlers.onRetry()).not.toThrow();
    expect(() => handlers.onDismiss()).not.toThrow();
  });
});
