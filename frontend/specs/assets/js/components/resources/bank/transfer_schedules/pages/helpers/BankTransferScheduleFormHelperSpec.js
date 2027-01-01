import BankTransferScheduleFormHelper from '../../../../../../../../../assets/js/components/resources/bank/transfer_schedules/pages/helpers/BankTransferScheduleFormHelper.jsx';
import { emptyScheduleFields } from '../../../../../../../../../assets/js/components/resources/bank/transfer_schedules/pages/controllers/scheduleFields.js';
import { renderedOutput } from '../../../../../../../../support/renderedOutput.js';

const OPTIONS = { heading: 'Edit', submitLabel: 'Save', cancelHref: '#/back' };
const SELECT = { groups: [], extra: [], placeholder: 'Choose' };

function render(state = {}) {
  return renderedOutput(BankTransferScheduleFormHelper.render({
    fields: emptyScheduleFields(),
    stopped: false,
    currency: 'BRL',
    sources: SELECT,
    destinations: SELECT,
    fieldErrors: {},
    submitError: null,
    loadError: null,
    pending: false,
    edit: false,
    idPrefix: 'x-',
    ...state,
  }, { onSubmit: Function.prototype, onFieldChange: Function.prototype }, OPTIONS));
}

describe('BankTransferScheduleFormHelper', () => {
  it('shows the due month only when yearly', () => {
    expect(render().contains('Due month')).toBeFalse();
    expect(render({ fields: { ...emptyScheduleFields(), frequency: 'yearly' } }).contains('Due month')).toBeTrue();
  });

  it('labels the amount with the currency and hints about dates', () => {
    const page = render();

    expect(page.contains('Amount (BRL)')).toBeTrue();
    expect(page.contains('next Monday')).toBeTrue();
    expect(render({ currency: null }).containsElement('label', 'Amount')).toBeTrue();
  });

  it('locks the frequency on edit only', () => {
    expect(render().contains('disabled=""')).toBeFalse();
    expect(render({ edit: true }).contains('disabled=""')).toBeTrue();
  });

  it('shows the stopped message with the error and a link instead of the form', () => {
    const page = render({ stopped: true, submitError: { kind: 'conflict', messages: ['Nope'] } });

    expect(page.containsInOrder('Nope', 'is stopped', 'href="#/back"')).toBeTrue();
    expect(page.containsTag('form')).toBeFalse();
  });

  it('shows loading, unless the load failed', () => {
    expect(render({ fields: null }).contains('Loading')).toBeTrue();
    expect(render({ fields: null, loadError: { kind: 'transient', message: 'x' } }).contains('Loading')).toBeFalse();
  });
});
