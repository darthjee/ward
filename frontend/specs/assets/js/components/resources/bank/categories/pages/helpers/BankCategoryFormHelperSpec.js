import BankCategoryFormHelper from '../../../../../../../../../assets/js/components/resources/bank/categories/pages/helpers/BankCategoryFormHelper.jsx';
import { classifyError } from '../../../../../../../../../assets/js/components/resources/bank/common/bankErrors.js';
import { renderedOutput } from '../../../../../../../../support/renderedOutput.js';

const noop = () => undefined;
const handlers = {
  onSubmit: noop, onFieldChange: noop, onRetry: noop, onDismiss: noop, onRetryLoad: noop,
};
const OPTIONS = { heading: 'New category', submitLabel: 'Create', cancelHref: '#/bank/categories' };

function output(state = {}) {
  return renderedOutput(BankCategoryFormHelper.render({
    fields: { name: '', kind: '' },
    fieldErrors: {},
    submitError: null,
    loadError: null,
    pending: false,
    idPrefix: 'x-',
    ...state,
  }, handlers, OPTIONS));
}

describe('BankCategoryFormHelper', () => {
  it('renders the name and the kind, with an empty kind placeholder first', () => {
    const page = output();

    expect(page.containsElement('h1', 'New category')).toBeTrue();
    expect(page.containsInOrder('Name', 'Kind', 'Choose a kind', 'Income', 'Expense', 'Create', 'Cancel'))
      .toBeTrue();
    expect(page.containsAttribute('href', '#/bank/categories')).toBeTrue();
  });

  it('shows the field errors', () => {
    const page = output({ fieldErrors: { name: 'Taken', kind: 'Choose one' } });

    expect(page.containsInOrder('Taken', 'Choose one')).toBeTrue();
  });

  it('disables the submit button while pending', () => {
    expect(output({ pending: true }).containsAttribute('disabled', '')).toBeTrue();
  });

  it('renders a loading notice until the fields are known', () => {
    const page = output({ fields: null });

    expect(page.contains('Loading')).toBeTrue();
    expect(page.containsTag('form')).toBeFalse();
  });

  it('renders the load error with Retry instead of the loading notice', () => {
    const page = output({ fields: null, loadError: classifyError(new TypeError('x')) });

    expect(page.contains('Retry')).toBeTrue();
    expect(page.contains('Loading')).toBeFalse();
  });
});
