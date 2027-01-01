import React from 'react';
import BankMenu from '../../../../../../../assets/js/components/common/header/bankMenu/BankMenu.jsx';
import {
  DEFAULT_OWNER_CONTEXT,
  OwnerContext,
} from '../../../../../../../assets/js/components/common/ownerContext/hooks/useOwnerContext.js';
import { renderedOutput } from '../../../../../../support/renderedOutput.js';

function withValue(props, value = {}) {
  return React.createElement(
    OwnerContext.Provider,
    { value: { ...DEFAULT_OWNER_CONTEXT, userId: 1, ...value } },
    React.createElement(BankMenu, props),
  );
}

describe('BankMenu', () => {
  it('renders nothing while logged out', () => {
    expect(renderedOutput(withValue({ loggedIn: false })).isEmpty()).toBeTrue();
  });

  it('renders nothing while pending', () => {
    expect(renderedOutput(withValue({ loggedIn: true, pending: true })).isEmpty()).toBeTrue();
  });

  it('links Accounts under Personal with zero organizations', () => {
    const page = renderedOutput(withValue({ loggedIn: true }, { orgs: [] }));

    expect(page.contains('Bank')).toBeTrue();
    expect(page.contains('href="#/bank/accounts"')).toBeTrue();
    expect(page.contains('Accounts')).toBeTrue();
  });

  it('links Accounts under the active organization', () => {
    const page = renderedOutput(withValue(
      { loggedIn: true },
      { context: { kind: 'organization', orgId: 5 }, orgs: [{ id: 5, name: 'Acme' }] },
    ));

    expect(page.contains('href="#/orgs/5/bank/accounts"')).toBeTrue();
  });

  it('links Debts under Personal and under the active organization', () => {
    const personal = renderedOutput(withValue({ loggedIn: true }));
    const org = renderedOutput(withValue(
      { loggedIn: true },
      { context: { kind: 'organization', orgId: 5 }, orgs: [{ id: 5, name: 'Acme' }] },
    ));

    expect(personal.containsInOrder('href="#/bank/debts"', 'Debts')).toBeTrue();
    expect(org.containsInOrder('href="#/orgs/5/bank/debts"', 'Debts')).toBeTrue();
  });

  it('links Credit cards after Debts under Personal and under the active organization', () => {
    const personal = renderedOutput(withValue({ loggedIn: true }));
    const org = renderedOutput(withValue(
      { loggedIn: true },
      { context: { kind: 'organization', orgId: 5 }, orgs: [{ id: 5, name: 'Acme' }] },
    ));

    expect(personal.containsInOrder('href="#/bank/debts"', 'href="#/bank/credit-cards"', 'Credit cards')).toBeTrue();
    expect(org.containsInOrder('href="#/orgs/5/bank/credit-cards"', 'Credit cards')).toBeTrue();
  });

  it('links Investments under Personal and under the active organization', () => {
    const personal = renderedOutput(withValue({ loggedIn: true }));
    const org = renderedOutput(withValue(
      { loggedIn: true },
      { context: { kind: 'organization', orgId: 5 }, orgs: [{ id: 5, name: 'Acme' }] },
    ));

    expect(personal.containsInOrder('href="#/bank/debts"', 'href="#/bank/investments"', 'Investments')).toBeTrue();
    expect(org.containsInOrder('href="#/orgs/5/bank/investments"', 'Investments')).toBeTrue();
  });

  it('links Providers after Investments under Personal and under the active organization', () => {
    const personal = renderedOutput(withValue({ loggedIn: true }));
    const org = renderedOutput(withValue(
      { loggedIn: true },
      { context: { kind: 'organization', orgId: 5 }, orgs: [{ id: 5, name: 'Acme' }] },
    ));

    expect(personal.containsInOrder('href="#/bank/investments"', 'href="#/bank/providers"', 'Providers')).toBeTrue();
    expect(org.containsInOrder('href="#/orgs/5/bank/providers"', 'Providers')).toBeTrue();
  });

  it('links Calendar after Providers under Personal and under the active organization', () => {
    const personal = renderedOutput(withValue({ loggedIn: true }));
    const org = renderedOutput(withValue(
      { loggedIn: true },
      { context: { kind: 'organization', orgId: 5 }, orgs: [{ id: 5, name: 'Acme' }] },
    ));

    expect(personal.containsInOrder('href="#/bank/providers"', 'href="#/bank/calendar"', 'Calendar')).toBeTrue();
    expect(org.containsInOrder('href="#/orgs/5/bank/calendar"', 'Calendar')).toBeTrue();
  });

  it('links Scheduled transfers before Calendar under Personal and under the active organization', () => {
    const personal = renderedOutput(withValue({ loggedIn: true }));
    const org = renderedOutput(withValue(
      { loggedIn: true },
      { context: { kind: 'organization', orgId: 5 }, orgs: [{ id: 5, name: 'Acme' }] },
    ));

    expect(personal.containsInOrder('href="#/bank/transfer-schedules"', 'Scheduled transfers', 'href="#/bank/calendar"')).toBeTrue();
    expect(org.containsInOrder('href="#/orgs/5/bank/transfer-schedules"', 'Scheduled transfers', 'href="#/orgs/5/bank/calendar"')).toBeTrue();
  });

  it('shows no disabled or stub entries', () => {
    const page = renderedOutput(withValue({ loggedIn: true }));

    expect(page.contains('disabled')).toBeFalse();
  });
});
