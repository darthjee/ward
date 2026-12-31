import React from 'react';
import BankCreditCardDetail from '../../../../../../../../assets/js/components/resources/bank/credit_cards/pages/BankCreditCardDetail.jsx';
import BankCreditCardDetailHelper from '../../../../../../../../assets/js/components/resources/bank/credit_cards/pages/helpers/BankCreditCardDetailHelper.jsx';
import {
  DEFAULT_OWNER_CONTEXT,
  OwnerContext,
} from '../../../../../../../../assets/js/components/common/ownerContext/hooks/useOwnerContext.js';
import { renderedOutput } from '../../../../../../../support/renderedOutput.js';
import BankAccountLoader, { buildBankAccountLoadEffect } from '../../../../../../../../assets/js/components/resources/bank/common/detail/controllers/BankAccountLoader.js';
import { guardAccountType } from '../../../../../../../../assets/js/components/resources/bank/common/detail/accountTypeGuard.js';
import { flushMicrotasks } from '../../../../../../../support/flushMicrotasks.js';
import { installFakeWindow, uninstallFakeWindow } from '../../../../../../../support/fakeWindow.js';

const ORG = { kind: 'organization', orgId: 5 };

function inContext(context = DEFAULT_OWNER_CONTEXT.context) {
  return () => React.createElement(
    OwnerContext.Provider,
    { value: { ...DEFAULT_OWNER_CONTEXT, context, userId: 1 } },
    React.createElement(BankCreditCardDetail),
  );
}

function capture(Page) {
  let captured;

  spyOn(BankCreditCardDetailHelper, 'render').and.callFake((state, handlers) => {
    captured = { state, handlers };
    return React.createElement('div');
  });
  renderedOutput(React.createElement(Page));

  return captured;
}

describe('BankCreditCardDetail', () => {
  afterEach(() => {
    uninstallFakeWindow();
  });

  it('renders the loading state with a link back to the Credit cards list', () => {
    const page = renderedOutput(React.createElement(inContext()));

    expect(page.contains('Loading')).toBeTrue();
    expect(page.containsAttribute('href', '#/bank/credit-cards')).toBeTrue();
  });

  it('reads the card id and the page from the hash under an organization', () => {
    installFakeWindow({ location: { hash: '#/orgs/5/bank/credit-cards/7?page=2' } });

    const { state } = capture(inContext(ORG));

    expect(state).toEqual(jasmine.objectContaining({
      context: ORG, accountId: '7', page: 2, data: null, error: null, actionPending: null, confirmation: null,
    }));
    expect(state.form.editing).toBeNull();
  });

  it('passes the detail handlers', () => {
    installFakeWindow({ location: { hash: '#/bank/credit-cards/7' } });

    const { handlers } = capture(inContext());

    expect(Object.keys(handlers)).toEqual(jasmine.arrayContaining([
      'onStartNew', 'onSubmit', 'onEdit', 'onNavigate', 'onArchive', 'onUnarchive', 'onDeleteAccount', 'onConfirm',
    ]));
    expect(() => handlers.onStartNew({ direction: 'in', description: 'Payment', amount: '' })).not.toThrow();
  });

  [['Personal', { kind: 'personal' }, ''], ['an organization', ORG, '/orgs/5']].forEach(([label, context, prefix]) => {
    it(`redirects an investment deep-linked under /bank/credit-cards to the investments detail, in ${label}`, async () => {
      const client = jasmine.createSpyObj('client', ['getAccount', 'listTransactions']);
      const callbacks = jasmine.createSpyObj('callbacks', ['onLoaded', 'onNotFound', 'onError']);
      const navigate = jasmine.createSpy('navigate');

      client.getAccount.and.resolveTo({ id: 3, type: 'investment' });
      client.listTransactions.and.resolveTo({ transactions: [], opening: null, pagination: { total_count: 0, total_pages: 1 } });
      buildBankAccountLoadEffect(new BankAccountLoader(client), context, 3, 1, guardAccountType(
        callbacks,
        { base: '/bank/credit-cards', context, navigate },
      ))();
      await flushMicrotasks();
      await flushMicrotasks();

      expect(navigate).toHaveBeenCalledWith(`#${prefix}/bank/investments/3`);
      expect(callbacks.onNotFound).not.toHaveBeenCalled();
      expect(callbacks.onLoaded).not.toHaveBeenCalled();
    });
  });

  [['debt', 'debts', '/bank/credit-cards'], ['credit_card', 'credit-cards', '/bank/debts']].forEach(([type, section, base]) => {
    it(`redirects a ${type} opened under ${base} to its own detail`, () => {
      const callbacks = jasmine.createSpyObj('callbacks', ['onLoaded', 'onNotFound', 'onError']);
      const navigate = jasmine.createSpy('navigate');

      guardAccountType(callbacks, { base, context: ORG, navigate }).onLoaded({ account: { id: 4, type } });

      expect(navigate).toHaveBeenCalledWith(`#/orgs/5/bank/${section}/4`);
      expect(callbacks.onLoaded).not.toHaveBeenCalled();
    });
  });
});
