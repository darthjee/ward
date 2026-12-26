import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import useLedgerForm, {
  initialLedgerForm,
  ledgerFormActions,
} from '../../../../../../../../../assets/js/components/resources/bank/common/detail/hooks/useLedgerForm.js';

describe('useLedgerForm', () => {
  let form;
  let actions;

  beforeEach(() => {
    form = initialLedgerForm('2026-05-10');
    actions = ledgerFormActions((next) => {
      form = typeof next === 'function' ? next(form) : next;
    });
  });

  it('starts as a new, clean, idle form with Notes closed', () => {
    expect(form).toEqual({
      editing: null,
      values: {
        date: '2026-05-10', direction: 'out', amount: '', description: '', notes: '', counterparty: '', categoryId: '',
      },
      baseline: form.values,
      notesOpen: false,
      counterpartyOpen: false,
      categoryOpen: false,
      fieldErrors: {},
      error: null,
      pending: false,
    });
  });

  it('merges a patch', () => {
    actions.update({ pending: true });

    expect(form.pending).toBeTrue();
  });

  it('changes a value', () => {
    actions.changeValue('amount', '3');

    expect(form.values.amount).toBe('3');
    expect(form.baseline.amount).toBe('');
  });

  it('toggles the notes', () => {
    actions.toggleNotes();

    expect(form.notesOpen).toBeTrue();
  });

  it('toggles the counterparty', () => {
    actions.toggleCounterparty();

    expect(form.counterpartyOpen).toBeTrue();
  });

  it('toggles the category', () => {
    actions.toggleCategory();

    expect(form.categoryOpen).toBeTrue();
  });

  it('loads a transaction, opening Category when present', () => {
    actions.startEdit({
      id: 3, date: '2026-05-01', amount: '-2.00', description: 'Coffee', category_id: 7,
    });

    expect(form.categoryOpen).toBeTrue();
    expect(form.values.categoryId).toBe('7');
  });

  it('keeps Category closed for a transaction without category', () => {
    actions.startEdit({
      id: 3, date: '2026-05-01', amount: '2.00', description: 'Pay', category_id: null,
    });

    expect(form.categoryOpen).toBeFalse();
  });

  it('loads a transaction, opening Notes when present', () => {
    const transaction = {
      id: 3, date: '2026-05-01', amount: '-2.00', description: 'Coffee', notes: 'beans',
    };

    actions.startEdit(transaction);

    expect(form.editing).toBe(transaction);
    expect(form.values).toEqual(jasmine.objectContaining({ direction: 'out', amount: '2.00' }));
    expect(form.baseline).toBe(form.values);
    expect(form.notesOpen).toBeTrue();
  });

  it('keeps Notes closed for a transaction without notes', () => {
    actions.startEdit({
      id: 3, date: '2026-05-01', amount: '2.00', description: 'Pay', notes: null,
    });

    expect(form.notesOpen).toBeFalse();
    expect(form.values.direction).toBe('in');
  });

  it('loads a transaction, opening Counterparty when present', () => {
    const transaction = {
      id: 3, date: '2026-05-01', amount: '-2.00', description: 'Coffee', counterparty: 'Shop',
    };

    actions.startEdit(transaction);

    expect(form.counterpartyOpen).toBeTrue();
  });

  it('keeps Counterparty closed for a transaction without counterparty', () => {
    actions.startEdit({
      id: 3, date: '2026-05-01', amount: '2.00', description: 'Pay', counterparty: null,
    });

    expect(form.counterpartyOpen).toBeFalse();
  });

  it('starts a new transaction from a preset, clean and not editing', () => {
    actions.startEdit({
      id: 3, date: '2026-05-01', amount: '2.00', description: 'Pay', notes: 'x',
    });
    actions.update({ fieldErrors: { amount: 'bad' }, error: { kind: 'validation' } });
    actions.startNew({ direction: 'in', description: 'Payment', amount: '500.00' }, '2026-05-10');

    expect(form.editing).toBeNull();
    expect(form.values).toEqual({
      date: '2026-05-10', direction: 'in', amount: '500.00', description: 'Payment', notes: '', counterparty: '', categoryId: '',
    });
    expect(form.baseline).toBe(form.values);
    expect(form.fieldErrors).toEqual({});
    expect(form.error).toBeNull();
    expect(form.notesOpen).toBeFalse();
    expect(form.counterpartyOpen).toBeFalse();
  });

  it('starts a new empty transaction without a preset', () => {
    actions.changeValue('amount', '3');
    actions.startNew();

    expect(form.values.amount).toBe('');
    expect(form.values.direction).toBe('out');
    expect(form.baseline).toBe(form.values);
  });

  it('resets', () => {
    actions.update({ pending: true });
    actions.reset();

    expect(form.pending).toBeFalse();
  });

  it('exposes the initial form from the hook', () => {
    let result;
    const Probe = () => {
      result = useLedgerForm();
      return null;
    };

    renderToStaticMarkup(React.createElement(Probe));

    expect(result.form.editing).toBeNull();
    expect(result.actions.reset).toEqual(jasmine.any(Function));
  });
});
