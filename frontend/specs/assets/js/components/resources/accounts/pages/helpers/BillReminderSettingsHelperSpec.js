import BillReminderSettingsHelper from '../../../../../../../../assets/js/components/resources/accounts/pages/helpers/BillReminderSettingsHelper.jsx';
import { renderedOutput } from '../../../../../../../support/renderedOutput.js';

const BASELINE = { enabled: false, leadDays: 3 };

function buildState(overrides = {}) {
  return {
    loading: false, saving: false, enabled: false, leadDays: 3, baseline: BASELINE,
    fieldErrors: {}, submitError: null, success: false, ...overrides,
  };
}

function buildHandlers() {
  return jasmine.createSpyObj('handlers', ['onEnabledChange', 'onLeadDaysChange', 'onSubmit']);
}

function findAll(element, type, found = []) {
  if (Array.isArray(element)) {
    element.forEach((child) => findAll(child, type, found));
  } else if (element?.props) {
    if (element.type === type) {
      found.push(element);
    }
    findAll(element.props.children, type, found);
  }

  return found;
}

function controls(overrides, handlers = buildHandlers()) {
  const tree = BillReminderSettingsHelper.render(buildState(overrides), handlers);
  const [form] = findAll(tree, 'form');
  const [checkbox] = findAll(tree, 'input');
  const [button] = findAll(tree, 'button');
  const select = findAll(tree, 'select')[0];

  return { form, checkbox, button, select };
}

function renderPage(overrides) {
  return renderedOutput(BillReminderSettingsHelper.render(buildState(overrides), buildHandlers()));
}

describe('BillReminderSettingsHelper', () => {
  it('renders the texts and only the three lead options', () => {
    const page = renderPage();

    expect(page.contains('Bill Reminders')).toBeTrue();
    expect(page.contains('Email one reminder before an unpaid bill is due. Paid, skipped and archived bills are not sent.'))
      .toBeTrue();
    expect(page.containsInOrder('3 days', '7 days', '14 days', 'Save reminder settings')).toBeTrue();
    expect(page.containsAttribute('value', '')).toBeFalse();
    expect(page.contains('Loading reminder settings')).toBeFalse();
  });

  [
    ['loading', { loading: true, baseline: null, leadDays: null }, true, true],
    ['load failed', { baseline: null, leadDays: null }, true, true],
    ['saving', { saving: true, enabled: true }, true, true],
    ['unchanged', {}, false, true],
    ['dirty', { enabled: true }, false, false],
  ].forEach(([label, overrides, controlsDisabled, submitDisabled]) => {
    it(`sets the disabled state when ${label}`, () => {
      const { checkbox, select, button } = controls(overrides);

      expect(checkbox.props.disabled).toBe(controlsDisabled);
      expect(select.props.disabled).toBe(controlsDisabled);
      expect(button.props.disabled).toBe(submitDisabled);
    });
  });

  it('shows the loading line', () => {
    expect(renderPage({ loading: true }).contains('Loading reminder settings')).toBeTrue();
  });

  it('offers an empty placeholder while nothing is loaded', () => {
    expect(renderPage({ baseline: null, leadDays: null }).containsAttribute('value', '')).toBeTrue();
  });

  it('renders the alerts and the inline error', () => {
    const page = renderPage({
      submitError: 'Forbidden', success: true, fieldErrors: { leadDays: 'lead_days is wrong' },
    });

    expect(page.contains('Forbidden')).toBeTrue();
    expect(page.contains('Reminder settings saved.')).toBeTrue();
    expect(page.containsElement('div', 'lead_days is wrong')).toBeTrue();
    expect(page.contains('is-invalid')).toBeTrue();
  });

  it('wires the handlers', () => {
    const handlers = buildHandlers();
    const { form, checkbox, select } = controls({}, handlers);

    expect(form.props.onSubmit).toBe(handlers.onSubmit);
    expect(checkbox.props.onChange).toBe(handlers.onEnabledChange);
    expect(select.props.onChange).toBe(handlers.onLeadDaysChange);
  });
});
