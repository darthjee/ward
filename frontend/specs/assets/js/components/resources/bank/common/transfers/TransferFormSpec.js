import React from 'react';
import TransferForm, {
  DEBT_HINT, renderTransferForm,
} from '../../../../../../../../assets/js/components/resources/bank/common/transfers/TransferForm.jsx';
import { initialTransferForm } from '../../../../../../../../assets/js/components/resources/bank/common/transfers/controllers/TransferFormController.js';
import { localToday } from '../../../../../../../../assets/js/components/resources/bank/common/dates.js';
import { renderedOutput } from '../../../../../../../support/renderedOutput.js';

const ACCOUNT = { id: 3, name: 'Checking', currency: 'BRL' };
const GROUPS = [
  { type: 'regular', label: 'Accounts', accounts: [{ id: 4, name: 'Savings', type: 'regular' }] },
  { type: 'debt', label: 'Debts', accounts: [{ id: 5, name: 'Loan', type: 'debt' }] },
  { type: 'investment', label: 'Investments', accounts: [{ id: 6, name: 'Fund', type: 'investment' }] },
];
const LOADED = { groups: GROUPS, loading: false, error: null };
const SUBMIT_BUTTON = 'type="submit" class="btn btn-sm btn-primary"';
const HANDLERS = { onTransferChange: () => undefined };

describe('TransferForm', () => {
  function render({ state = {}, destinations = LOADED, values = {} } = {}) {
    const initial = initialTransferForm();
    const form = {
      ...initial, open: true, ...state, values: { ...initial.values, ...values },
    };

    return renderedOutput(renderTransferForm(form, destinations, HANDLERS, ACCOUNT));
  }

  function submitIsDisabled(output) {
    return output.contains(`${SUBMIT_BUTTON} disabled=""`);
  }

  it('renders only the button at first', () => {
    const output = renderedOutput(React.createElement(TransferForm, {
      context: { kind: 'personal' }, account: ACCOUNT, reload: () => undefined,
    }));

    expect(output.containsElement('button', 'Transfer')).toBeTrue();
    expect(output.containsAttribute('aria-expanded', 'false')).toBeTrue();
    expect(output.containsTag('form')).toBeFalse();
  });

  it('renders the fields and the grouped destinations', () => {
    const output = render();

    expect(output.containsAttribute('aria-label', 'Transfer')).toBeTrue();
    expect(output.containsInOrder('label="Accounts"', 'Savings', 'label="Debts"', 'Loan', 'label="Investments"', 'Fund')).toBeTrue();
    ['destination_account_id', 'amount', 'date', 'description', 'notes'].forEach((name) => {
      expect(output.containsAttribute('id', `transfer-${name}`)).toBeTrue();
    });
    expect(output.containsAttribute('max', localToday())).toBeTrue();
    expect(output.containsElement('button', 'Cancel')).toBeTrue();
    expect(submitIsDisabled(output)).toBeFalse();
    expect(output.contains(DEBT_HINT)).toBeFalse();
  });

  it('hints at the automatic labels, with a generic destination at first', () => {
    expect(render().containsAttribute('placeholder', 'Transfer to destination / Transfer from Checking')).toBeTrue();
  });

  it('names the chosen destination in the placeholder', () => {
    const output = render({ values: { destination_account_id: '4' } });

    expect(output.containsAttribute('placeholder', 'Transfer to Savings / Transfer from Checking')).toBeTrue();
  });

  it('warns that a transfer to a debt does not pay an occurrence', () => {
    expect(render({ values: { destination_account_id: '5' } }).contains(DEBT_HINT)).toBeTrue();
  });

  it('shows the field errors', () => {
    const output = render({ state: { errors: { destination_account_id: 'Account not available', amount: 'Bad amount' } } });

    expect(output.contains('is-invalid')).toBeTrue();
    expect(output.containsElement('div', 'Account not available')).toBeTrue();
    expect(output.containsElement('div', 'Bad amount')).toBeTrue();
  });

  it('reports an empty destination list and disables Submit', () => {
    const output = render({ destinations: { groups: [], loading: false, error: null } });

    expect(output.contains('No other active account in BRL.')).toBeTrue();
    expect(submitIsDisabled(output)).toBeTrue();
  });

  it('shows the load error with Retry', () => {
    const error = { kind: 'transient', message: 'Load failed', retry: () => undefined };
    const output = renderedOutput(renderTransferForm(
      { ...initialTransferForm(), open: true },
      { groups: null, loading: false, error },
      { ...HANDLERS, onTransferRetry: () => undefined },
      ACCOUNT,
    ));

    expect(output.contains('Load failed')).toBeTrue();
    expect(output.containsElement('button', 'Retry')).toBeTrue();
    expect(submitIsDisabled(output)).toBeTrue();
  });

  it('shows the submit error instead of the load error', () => {
    const output = render({
      state: { error: { kind: 'conflict', messages: ['Submit failed'] } },
      destinations: { ...LOADED, error: { kind: 'transient', message: 'Load failed' } },
    });

    expect(output.contains('Submit failed')).toBeTrue();
    expect(output.contains('Load failed')).toBeFalse();
  });

  it('disables Submit before the first load', () => {
    expect(submitIsDisabled(render({ destinations: { groups: null, loading: false, error: null } }))).toBeTrue();
  });

  it('disables Submit while pending', () => {
    expect(submitIsDisabled(render({ state: { pending: true } }))).toBeTrue();
  });
});
