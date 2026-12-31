import React from 'react';
import BankCreditCardNew from '../../../../../../../../assets/js/components/resources/bank/credit_cards/pages/BankCreditCardNew.jsx';
import BankCreditCardEdit from '../../../../../../../../assets/js/components/resources/bank/credit_cards/pages/BankCreditCardEdit.jsx';
import BankCreditCardFormHelper from '../../../../../../../../assets/js/components/resources/bank/credit_cards/pages/helpers/BankCreditCardFormHelper.jsx';
import BankCreditCardNewController from '../../../../../../../../assets/js/components/resources/bank/credit_cards/pages/controllers/BankCreditCardNewController.js';
import BankCreditCardEditController from '../../../../../../../../assets/js/components/resources/bank/credit_cards/pages/controllers/BankCreditCardEditController.js';
import {
  DEFAULT_OWNER_CONTEXT,
  OwnerContext,
} from '../../../../../../../../assets/js/components/common/ownerContext/hooks/useOwnerContext.js';
import { renderedOutput } from '../../../../../../../support/renderedOutput.js';
import { installFakeWindow, uninstallFakeWindow } from '../../../../../../../support/fakeWindow.js';
import { itGatesThePageByRole } from '../../../../../../../support/roleGatedPageExamples.js';

const PERSONAL = { kind: 'personal' };
const ORG = { kind: 'organization', orgId: 5 };

function inContext(Page, context = PERSONAL) {
  return () => React.createElement(
    OwnerContext.Provider,
    { value: { ...DEFAULT_OWNER_CONTEXT, context, userId: 1, role: 'owner' } },
    React.createElement(Page),
  );
}

function capture(Page) {
  let captured;

  spyOn(BankCreditCardFormHelper, 'render').and.callFake((state, handlers, options) => {
    captured = { state, handlers, options };
    return React.createElement('div');
  });
  renderedOutput(React.createElement(Page));

  return captured;
}

const fakeEvent = () => ({ preventDefault: jasmine.createSpy('preventDefault') });

describe('bank credit card form pages', () => {
  afterEach(() => {
    uninstallFakeWindow();
  });

  describe('BankCreditCardNew', () => {
    itGatesThePageByRole({ Page: BankCreditCardNew, Helper: BankCreditCardFormHelper, hash: '#/orgs/5/bank/credit-cards/new' });

    it('renders an idle card create form in Personal', () => {
      const page = renderedOutput(React.createElement(inContext(BankCreditCardNew)));

      expect(page.containsElement('h1', 'New card')).toBeTrue();
      expect(page.containsAttribute('href', '#/bank/credit-cards')).toBeTrue();
      expect(page.containsInOrder('Issuer', 'Card reference (optional)', 'Opening date', 'Closing day', 'Due day')).toBeTrue();
      expect(page.contains('name="type"')).toBeFalse();
      expect(page.contains('name="branch"')).toBeFalse();
      expect(page.contains('name="opening_balance"')).toBeFalse();
    });

    it('builds the cancel link under an organization, with the empty card fields', () => {
      const { options, state } = capture(inContext(BankCreditCardNew, ORG));

      expect(options.cancelHref).toBe('#/orgs/5/bank/credit-cards');
      expect(state.fields.opening_balance).toBe('0');
      expect(state.idPrefix).toBe('bank-credit-card-new-');
      expect(state.fields).toEqual(jasmine.objectContaining({ closing_day: '', due_day: '', bills_from: '', show_in_calendar: true, paying_account_id: '' }));
      expect(state.payingAccounts).toBeNull();
    });

    it('renders the schedule inputs', () => {
      const page = renderedOutput(React.createElement(inContext(BankCreditCardNew)));

      expect(page.containsInOrder('Bills from', 'Show in Calendar', 'Default paying account')).toBeTrue();
    });

    it('submits the current fields through the card controller', async () => {
      spyOn(BankCreditCardNewController.prototype, 'handleSubmit').and.resolveTo();
      const { handlers, state } = capture(inContext(BankCreditCardNew));
      const event = fakeEvent();

      await handlers.onSubmit(event);
      await handlers.onRetry();

      expect(event.preventDefault).toHaveBeenCalled();
      expect(BankCreditCardNewController.prototype.handleSubmit).toHaveBeenCalledWith(state.fields);
      expect(BankCreditCardNewController.prototype.handleSubmit.calls.count()).toBe(2);
    });
  });

  describe('BankCreditCardEdit', () => {
    itGatesThePageByRole({ Page: BankCreditCardEdit, Helper: BankCreditCardFormHelper, hash: '#/orgs/5/bank/credit-cards/12/edit' });

    beforeEach(() => {
      installFakeWindow({ location: { hash: '#/orgs/5/bank/credit-cards/7/edit' } });
    });

    it('renders the loading state', () => {
      const page = renderedOutput(React.createElement(inContext(BankCreditCardEdit, ORG)));

      expect(page.containsElement('h1', 'Edit card')).toBeTrue();
      expect(page.contains('Loading')).toBeTrue();
    });

    it('reads the card id from the hash for the cancel link', () => {
      const { options, state } = capture(inContext(BankCreditCardEdit, ORG));

      expect(options.cancelHref).toBe('#/orgs/5/bank/credit-cards/7');
      expect(state.fields).toBeNull();
      expect(state.idPrefix).toBe('bank-credit-card-edit-');
      expect(state.payingAccounts).toBeNull();
    });

    it('does not submit before the card is loaded, and wires retries', () => {
      spyOn(BankCreditCardEditController.prototype, 'handleSubmit');
      const { handlers } = capture(inContext(BankCreditCardEdit, ORG));

      handlers.onSubmit(fakeEvent());

      expect(BankCreditCardEditController.prototype.handleSubmit).not.toHaveBeenCalled();

      handlers.onRetry();
      handlers.onRetryLoad();

      expect(BankCreditCardEditController.prototype.handleSubmit).toHaveBeenCalledWith('7', null, null);
    });
  });
});
