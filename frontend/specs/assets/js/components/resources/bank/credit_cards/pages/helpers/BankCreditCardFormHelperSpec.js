import BankCreditCardFormHelper, {
  CARD_REFERENCE_HINT,
  CYCLE_HELP,
} from '../../../../../../../../../assets/js/components/resources/bank/credit_cards/pages/helpers/BankCreditCardFormHelper.jsx';
import {
  emptyCreditCardFields,
} from '../../../../../../../../../assets/js/components/resources/bank/credit_cards/pages/controllers/creditCardFormFields.js';
import { renderedOutput } from '../../../../../../../../support/renderedOutput.js';

const handlers = {
  onFieldChange: () => undefined, onCurrencyChange: () => undefined, onSubmit: () => undefined,
};

function output(state = {}) {
  return renderedOutput(BankCreditCardFormHelper.render({
    fields: emptyCreditCardFields('BRL', '2026-01-01'),
    fieldErrors: {},
    payingAccounts: [{ id: 9, name: 'Main', currency: 'BRL' }],
    idPrefix: 'card-',
    ...state,
  }, handlers, { heading: 'New card', submitLabel: 'Create', cancelHref: '#/bank/credit-cards' }));
}

describe('BankCreditCardFormHelper', () => {
  it('renders the card fields in order', () => {
    expect(output().containsInOrder(
      'Name', 'Issuer', 'Card reference (optional)', 'Opening date', 'Closing day', 'Due day',
      'Bills from', 'Show in Calendar', 'Default paying account', 'Main', 'Notes',
    )).toBeTrue();
  });

  it('renders the hints', () => {
    const page = output();

    expect(page.contains(CARD_REFERENCE_HINT)).toBeTrue();
    expect(page.contains('Nothing is paid automatically.')).toBeTrue();
    expect(CYCLE_HELP.length).toBe(4);
  });

  it('has no branch, opening balance or CVV input', () => {
    const page = output();

    expect(page.contains('name="branch"')).toBeFalse();
    expect(page.contains('name="opening_balance"')).toBeFalse();
    expect(page.contains('CVV')).toBeFalse();
  });

  it('renders only the name for an archived card', () => {
    const page = output({ archived: true });

    expect(page.contains('name="name"')).toBeTrue();
    expect(page.contains('Closing day')).toBeFalse();
  });

  it('shows the field errors', () => {
    expect(output({ fieldErrors: { due_day: 'Missing day' } }).contains('Missing day')).toBeTrue();
  });
});
