import LedgerFormHelper, { CLEARED_HINT } from '../../../../../../../../../assets/js/components/resources/bank/common/detail/helpers/LedgerFormHelper.jsx';
import { CATEGORIES_UNAVAILABLE_HINT } from '../../../../../../../../../assets/js/components/resources/bank/common/detail/helpers/CategoryFieldHelper.jsx';
import { initialLedgerForm } from '../../../../../../../../../assets/js/components/resources/bank/common/detail/hooks/useLedgerForm.js';
import { classifyError } from '../../../../../../../../../assets/js/components/resources/bank/common/bankErrors.js';
import ApiError from '../../../../../../../../../assets/js/client/api/ApiError.js';
import linkedRow from '../../../../../../../../support/linkedRow.js';
import { renderedOutput } from '../../../../../../../../support/renderedOutput.js';

function findAll(node, predicate, acc = []) {
  if (Array.isArray(node)) {
    node.forEach((child) => findAll(child, predicate, acc));
    return acc;
  }

  if (!node || typeof node !== 'object') {
    return acc;
  }

  if (predicate(node)) {
    acc.push(node);
  }

  return findAll(node.props?.children, predicate, acc);
}

describe('LedgerFormHelper', () => {
  let handlers;

  beforeEach(() => {
    handlers = jasmine.createSpyObj('handlers', ['onSubmit', 'onFieldChange', 'onDirectionChange', 'onToggleNotes', 'onToggleCounterparty', 'onToggleCategory', 'onCancelEdit']);
  });

  function state(form = {}) {
    return { form: { ...initialLedgerForm('2026-05-10'), ...form }, today: '2026-05-10', idPrefix: 'ledger-' };
  }

  function output(form) {
    return renderedOutput(LedgerFormHelper.render(state(form), handlers));
  }

  it('renders date, Out / In, amount and description, defaulting to today and Out', () => {
    const page = output();

    expect(page.containsInOrder('New transaction', 'type="date"', 'Out', 'In', 'Amount', 'Description')).toBeTrue();
    expect(page.containsAttribute('max', '2026-05-10')).toBeTrue();
    expect(page.containsAttribute('value', '2026-05-10')).toBeTrue();
    expect(page.containsInOrder('aria-pressed="true"', 'Out')).toBeTrue();
    expect(page.contains('>Add<')).toBeTrue();
  });

  it('hides the notes field until toggled', () => {
    expect(output().contains('ledger-notes')).toBeFalse();
    expect(output({ notesOpen: true }).contains('id="ledger-notes"')).toBeTrue();
  });

  it('hides the counterparty field until toggled', () => {
    expect(output().contains('ledger-counterparty')).toBeFalse();
    expect(output({ counterpartyOpen: true }).contains('id="ledger-counterparty"')).toBeTrue();
  });

  it('renders the editing title with Save and Cancel', () => {
    const page = output({ editing: { id: 3, description: 'Coffee' } });

    expect(page.contains('Editing “Coffee”')).toBeTrue();
    expect(page.contains('>Save<')).toBeTrue();
    expect(page.contains('>Cancel<')).toBeTrue();
  });

  it('shows field errors on the row, keeping the values', () => {
    const page = output({
      values: { ...initialLedgerForm('2026-05-10').values, amount: '1.234' },
      fieldErrors: { amount: 'Use at most 2 decimal places.' },
    });

    expect(page.containsAttribute('value', '1.234')).toBeTrue();
    expect(page.containsInOrder('is-invalid', 'Use at most 2 decimal places.')).toBeTrue();
  });

  it('shows a backend 400 on the row', () => {
    expect(output({ error: classifyError(new ApiError(400, 'Bad amount', 'BAD_REQUEST')) }).contains('Bad amount')).toBeTrue();
  });

  it('disables Save while pending', () => {
    expect(output({ pending: true }).containsInOrder('type="submit"', 'disabled=""')).toBeTrue();
  });

  it('wires the toggle buttons', () => {
    const element = LedgerFormHelper.render(state({ editing: { id: 3, description: 'x' } }), handlers);
    const buttons = findAll(element, (node) => typeof node.props?.onClick === 'function');

    buttons.forEach((button) => button.props.onClick());

    expect(handlers.onDirectionChange).toHaveBeenCalledWith('out');
    expect(handlers.onDirectionChange).toHaveBeenCalledWith('in');
    expect(handlers.onCancelEdit).toHaveBeenCalled();
    expect(handlers.onToggleNotes).toHaveBeenCalled();
    expect(handlers.onToggleCounterparty).toHaveBeenCalled();
    expect(handlers.onToggleCategory).toHaveBeenCalled();
  });

  describe('category picker', () => {
    const categories = [
      { id: 1, name: 'Food', kind: 'expense', archived_at: null },
      { id: 2, name: 'Old', kind: 'expense', archived_at: '2026-01-01T00:00:00Z' },
      { id: 3, name: 'Salary', kind: 'income', archived_at: null },
    ];
    const editing = { id: 9, description: 'Coffee', category_id: 2 };

    function picker(form = {}, list = categories) {
      const values = { ...initialLedgerForm('2026-05-10').values, ...form.values };
      const tree = LedgerFormHelper.render(
        { ...state({ categoryOpen: true, ...form, values }), categories: list }, handlers,
      );

      return renderedOutput(tree);
    }

    it('is hidden until toggled, under a Category link', () => {
      const page = output();

      expect(page.contains('ledger-categoryId')).toBeFalse();
      expect(page.contains('>Category<')).toBeTrue();
      expect(picker().contains('>Hide category<')).toBeTrue();
    });

    it('groups the non-archived categories by kind, after No category', () => {
      const page = picker();

      expect(page.containsInOrder('id="ledger-categoryId"', 'No category', 'label="Expense"', 'Food', 'label="Income"', 'Salary')).toBeTrue();
      expect(page.contains('Old')).toBeFalse();
    });

    it('keeps the archived category already assigned', () => {
      const page = picker({ editing, values: { categoryId: '2' } });

      expect(page.contains('Old (archived)')).toBeTrue();
      expect(page.containsInOrder('value="2"', 'selected=""', 'Old (archived)')).toBeTrue();
    });

    it('shows No category for a pick no longer offered', () => {
      const page = picker({ values: { categoryId: '2' } });

      expect(page.containsInOrder('value=""', 'selected=""', 'No category')).toBeTrue();
    });

    it('offers only No category without categories', () => {
      const page = picker({}, []);

      expect(page.contains('No category')).toBeTrue();
      expect(page.contains('optgroup')).toBeFalse();
      expect(page.contains(CATEGORIES_UNAVAILABLE_HINT)).toBeFalse();
    });

    it('is disabled with a hint while the list is unavailable', () => {
      const page = picker({}, null);

      expect(page.containsInOrder('id="ledger-categoryId"', 'disabled=""', CATEGORIES_UNAVAILABLE_HINT)).toBeTrue();
    });

    it('stays enabled on a cleared row', () => {
      const cleared = { id: 3, description: 'x', reconciliation: { id: 2, status: 'finished', statement_date: '2026-03-31' } };
      const tree = LedgerFormHelper.render(
        { ...state({ editing: cleared, categoryOpen: true }), categories }, handlers,
      );
      const page = renderedOutput(tree);

      expect(page.contains('<select id="ledger-categoryId" name="categoryId" class="form-select form-select-sm">')).toBeTrue();
    });
  });

  function controls(form) {
    const tree = LedgerFormHelper.render(state(form), handlers);
    const named = (name) => findAll(tree, (node) => node.props?.name === name)[0];
    const directionButtons = findAll(tree, (node) => node.props?.['aria-pressed'] !== undefined);

    return { named, directionButtons };
  }

  describe('linked rows', () => {
    const finished = { id: 2, status: 'finished', statement_date: '2026-03-31' };

    it('disables the direction toggle', () => {
      const { directionButtons } = controls({ editing: linkedRow() });

      expect(directionButtons.length).toBe(2);
      directionButtons.forEach((button) => expect(button.props.disabled).toBeTrue());
    });

    it('keeps date and amount editable on an open pair, hinting the mirrored amount', () => {
      const { named } = controls({ editing: linkedRow() });

      expect(named('date').props.readOnly).toBeFalse();
      expect(named('amount').props.readOnly).toBeFalse();
      expect(output({ editing: linkedRow() }).contains('Also updates Savings.')).toBeTrue();
    });

    [['cleared', { cleared: true }], ['archived', { account_archived: true }]].forEach(([label, counterpart]) => {
      it(`locks only the amount when the counterpart is ${label}`, () => {
        const editing = linkedRow(counterpart);
        const { named } = controls({ editing, notesOpen: true, counterpartyOpen: true });
        const page = output({ editing });

        expect(named('amount').props.readOnly).toBeTrue();
        expect(named('date').props.readOnly).toBeFalse();
        expect(named('description').props.readOnly).toBeUndefined();
        expect(named('notes').props.readOnly).toBeUndefined();
        expect(named('counterparty').props.readOnly).toBeUndefined();
        expect(page.contains(`Locked — the other side, in Savings, is ${label}.`)).toBeTrue();
        expect(page.contains('Also updates')).toBeFalse();
      });
    });

    it('keeps the cleared hint and locks when the row itself is cleared', () => {
      const editing = linkedRow({ cleared: true }, { reconciliation: finished });
      const { named } = controls({ editing });
      const page = output({ editing });

      expect(named('date').props.readOnly).toBeTrue();
      expect(named('amount').props.readOnly).toBeTrue();
      expect(page.contains(CLEARED_HINT)).toBeTrue();
      expect(page.contains('the other side')).toBeFalse();
    });

    [['a null transfer', { transfer: null }], ['no transfer field', {}]].forEach(([label, attrs]) => {
      it(`leaves a row with ${label} unchanged`, () => {
        const editing = { id: 3, description: 'Coffee', ...attrs };
        const { named, directionButtons } = controls({ editing });
        const page = output({ editing });

        expect(named('amount').props.readOnly).toBeFalse();
        directionButtons.forEach((button) => expect(button.props.disabled).toBeFalse());
        expect(page.contains('Also updates')).toBeFalse();
        expect(page.contains('the other side')).toBeFalse();
      });
    });
  });

  describe('locked fields on a cleared row', () => {
    const cleared = { id: 3, description: 'Coffee', reconciliation: { id: 2, status: 'finished', statement_date: '2026-03-31' } };

    it('makes date and amount read-only and disables the direction toggle', () => {
      const { named, directionButtons } = controls({ editing: cleared });

      expect(named('date').props.readOnly).toBeTrue();
      expect(named('amount').props.readOnly).toBeTrue();
      expect(directionButtons.length).toBe(2);
      directionButtons.forEach((button) => expect(button.props.disabled).toBeTrue());
    });

    it('keeps description and notes editable', () => {
      const { named } = controls({ editing: cleared, notesOpen: true, counterpartyOpen: true });

      expect(named('description').props.readOnly).toBeUndefined();
      expect(named('notes').props.readOnly).toBeUndefined();
      expect(named('counterparty').props.readOnly).toBeUndefined();
    });

    it('shows the hint', () => {
      expect(output({ editing: cleared }).contains(CLEARED_HINT)).toBeTrue();
    });

    it('locks nothing when editing an uncleared row', () => {
      const { named, directionButtons } = controls({ editing: { id: 3, description: 'Coffee', reconciliation: null } });

      expect(named('date').props.readOnly).toBeFalse();
      expect(named('amount').props.readOnly).toBeFalse();
      directionButtons.forEach((button) => expect(button.props.disabled).toBeFalse());
      expect(output({ editing: { id: 3, description: 'Coffee', reconciliation: null } }).contains(CLEARED_HINT)).toBeFalse();
    });

    it('locks nothing when editing a row on an open statement', () => {
      const open = { id: 3, description: 'Coffee', reconciliation: { id: 4, status: 'open', statement_date: '2026-04-30' } };
      const { named } = controls({ editing: open });

      expect(named('date').props.readOnly).toBeFalse();
      expect(named('amount').props.readOnly).toBeFalse();
    });

    it('locks nothing on the create form', () => {
      const { named, directionButtons } = controls();

      expect(named('date').props.readOnly).toBeFalse();
      expect(named('amount').props.readOnly).toBeFalse();
      directionButtons.forEach((button) => expect(button.props.disabled).toBeFalse());
    });
  });
});
