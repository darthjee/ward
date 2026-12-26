import { formatDate } from '../../../../../../../../../assets/js/components/resources/bank/common/dates.js';
import LedgerTableHelper from '../../../../../../../../../assets/js/components/resources/bank/common/detail/helpers/LedgerTableHelper.jsx';
import { formatMoney } from '../../../../../../../../../assets/js/components/resources/bank/common/amounts.js';
import DisplayLocale from '../../../../../../../../../assets/js/utils/locale/DisplayLocale.js';
import { renderedOutput } from '../../../../../../../../support/renderedOutput.js';

const ROWS = [
  {
    id: 2, date: '2026-05-02', amount: '-12.50', description: 'Coffee', notes: 'beans', counterparty: 'Cafe', balance: '87.50', payment_generated: false,
  },
  {
    id: 1, date: '2026-05-01', amount: '100.00', description: 'Salary', notes: null, counterparty: null, balance: '100.00', payment_generated: true,
  },
];
const OPENING = { date: '2026-04-01', amount: '0.00', balance: '0.00' };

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

describe('LedgerTableHelper', () => {
  let handlers;

  beforeEach(() => {
    handlers = { onEdit: jasmine.createSpy('onEdit'), onDeleteTransaction: jasmine.createSpy('onDeleteTransaction') };
  });

  function state(overrides = {}) {
    return {
      ledger: { transactions: ROWS, opening: null },
      currency: 'BRL',
      editingId: null,
      readOnly: false,
      busy: false,
      canDelete: true,
      canEditPaymentTransactions: true,
      page: 1,
      firstPageHref: '#/bank/accounts/12?page=1',
      ...overrides,
    };
  }

  function output(overrides) {
    return renderedOutput(LedgerTableHelper.render(state(overrides), handlers));
  }

  it('renders the columns', () => {
    expect(output().containsInOrder('Date', 'Description', 'Amount', 'Balance')).toBeTrue();
  });

  it('renders rows newest first, as returned, with formatted amounts and running balances', () => {
    expect(output().containsInOrder(
      formatDate('2026-05-02'), 'Coffee', 'Counterparty: Cafe', 'beans', formatMoney('-12.50', 'BRL'), formatMoney('87.50', 'BRL'), formatDate('2026-05-01'), 'Salary',
    )).toBeTrue();
  });

  it('renders the counterparty between the description and the notes, and nothing when absent', () => {
    expect(output().containsInOrder('Coffee', 'Counterparty: Cafe', 'beans')).toBeTrue();
    expect(output({ ledger: { transactions: [ROWS[1]], opening: null } }).contains('Counterparty:')).toBeFalse();
  });

  describe('category line', () => {
    const categories = [
      { id: 1, name: 'Food', archived_at: null },
      { id: 2, name: 'Old', archived_at: '2026-01-01T00:00:00Z' },
    ];
    const ledger = (categoryId) => ({ transactions: [{ ...ROWS[0], category_id: categoryId }], opening: null });

    it('shows the category under the description, above the counterparty', () => {
      expect(output({ ledger: ledger(1), categories })
        .containsInOrder('Coffee', 'Category: Food', 'Counterparty: Cafe')).toBeTrue();
    });

    it('marks an archived category, also on an archived account', () => {
      expect(output({ ledger: ledger(2), categories, readOnly: true }).contains('Category: Old (archived)')).toBeTrue();
    });

    [['no category', null, categories], ['an unknown id', 9, categories], ['an unavailable list', 1, null]]
      .forEach(([label, categoryId, list]) => {
        it(`renders nothing with ${label}`, () => {
          expect(output({ ledger: ledger(categoryId), categories: list }).contains('Category:')).toBeFalse();
        });
      });
  });

  it('renders the opening row last, without actions, only when present', () => {
    const withOpening = output({ ledger: { transactions: ROWS, opening: OPENING } });

    expect(withOpening.containsInOrder('Salary', 'Opening balance')).toBeTrue();
    expect(withOpening.containsInOrder('Opening balance', 'Edit')).toBeFalse();
    expect(output().contains('Opening balance')).toBeFalse();
  });

  it('renders only the opening row on a single page without transactions', () => {
    const page = output({ ledger: { transactions: [], opening: OPENING } });

    expect(page.contains('Opening balance')).toBeTrue();
    expect(page.contains('No transactions on this page')).toBeFalse();
  });

  it('shows the past-the-end message with a link to page 1', () => {
    const page = output({ ledger: { transactions: [], opening: null }, page: 9 });

    expect(page.contains('No transactions on this page')).toBeTrue();
    expect(page.containsAttribute('href', '#/bank/accounts/12?page=1')).toBeTrue();
  });

  it('highlights the row being edited', () => {
    expect(output({ editingId: 1 }).containsInOrder('Coffee', 'table-warning', 'Salary')).toBeTrue();
  });

  it('wires Edit and Delete per row', () => {
    const buttons = findAll(LedgerTableHelper.render(state(), handlers), (node) => typeof node.props?.onClick === 'function');

    buttons[0].props.onClick();
    buttons[1].props.onClick();

    expect(handlers.onEdit).toHaveBeenCalledWith(ROWS[0]);
    expect(handlers.onDeleteTransaction).toHaveBeenCalledWith(ROWS[0]);
  });

  it('hides Delete but keeps Edit without the delete permission', () => {
    const page = output({ canDelete: false });

    expect(page.contains('Delete')).toBeFalse();
    expect(page.contains('Edit')).toBeTrue();
  });

  it('hides Edit on a payment-generated row without the payment permission', () => {
    const page = output({ canEditPaymentTransactions: false, canDelete: false });

    expect(page.containsInOrder('Coffee', 'Edit', 'Salary')).toBeTrue();
    expect(page.containsInOrder('Salary', 'Edit')).toBeFalse();
  });

  it('shows Edit on every row with the payment permission', () => {
    const editButtons = findAll(
      LedgerTableHelper.render(state({ canDelete: false }), handlers),
      (node) => typeof node.props?.onClick === 'function',
    );

    editButtons.forEach((button) => button.props.onClick());

    expect(handlers.onEdit.calls.allArgs()).toEqual([[ROWS[0]], [ROWS[1]]]);
  });

  it('shows Edit on a row without the payment_generated field', () => {
    const row = { ...ROWS[1], payment_generated: undefined };
    const page = output({ canEditPaymentTransactions: false, ledger: { transactions: [row], opening: null } });

    expect(page.containsInOrder('Salary', 'Edit')).toBeTrue();
  });

  it('hides every action on an archived account, keeping the ledger readable', () => {
    const page = output({ readOnly: true, ledger: { transactions: ROWS, opening: OPENING } });

    expect(page.contains('Edit')).toBeFalse();
    expect(page.contains('Delete')).toBeFalse();
    expect(page.containsInOrder('Coffee', 'Salary', 'Opening balance')).toBeTrue();
  });

  it('renders the optional per-row slot under the description', () => {
    const renderRowExtra = jasmine.createSpy('renderRowExtra').and.callFake((row) => (row.id === 2 ? 'EXTRA' : null));
    const page = output({ renderRowExtra });

    expect(page.containsInOrder('Coffee', 'beans', 'EXTRA', formatMoney('-12.50', 'BRL'), 'Salary')).toBeTrue();
    expect(renderRowExtra).toHaveBeenCalledWith(ROWS[1]);
  });

  it('keeps the per-row slot on an archived account, without Edit / Delete', () => {
    const page = output({ readOnly: true, renderRowExtra: () => 'EXTRA' });

    expect(page.containsInOrder('Coffee', 'EXTRA')).toBeTrue();
    expect(page.contains('Delete')).toBeFalse();
  });

  it('disables Delete while an action is in flight', () => {
    expect(output({ busy: true }).contains('disabled=""')).toBeTrue();
  });

  it('escapes descriptions, notes and counterparty', () => {
    const page = output({
      ledger: { transactions: [{ ...ROWS[0], description: '<b>x</b>', notes: '<i>y</i>', counterparty: '<i>z</i>' }], opening: null },
    });

    expect(page.contains('<b>x</b>')).toBeFalse();
    expect(page.contains('<i>y</i>')).toBeFalse();
    expect(page.contains('<i>z</i>')).toBeFalse();
    expect(page.contains('&lt;b&gt;x&lt;/b&gt;')).toBeTrue();
    expect(page.contains('&lt;i&gt;z&lt;/i&gt;')).toBeTrue();
  });

  it('renders dates in the display locale', () => {
    DisplayLocale.set('pt-BR');
    const page = output();
    DisplayLocale.set(null);

    expect(page.containsInOrder('02/05/2026', 'Coffee', '01/05/2026', 'Salary')).toBeTrue();
  });

  describe('in reconcile mode', () => {
    const ACCOUNT = { opening_date: '2026-01-01' };
    const STATEMENT = { id: 4, statement_date: '2026-05-01' };

    function reconcileState(extra = {}) {
      return {
        account: ACCOUNT, statement: STATEMENT, ticked: new Map(), onlyUncleared: false, ...extra,
      };
    }

    function reconcileOutput(extra, overrides) {
      handlers.reconcile = { onToggle: jasmine.createSpy('onToggle') };

      return renderedOutput(LedgerTableHelper.render(state({ reconcile: reconcileState(extra), ...overrides }), handlers));
    }

    it('adds the Cleared column only in reconcile mode', () => {
      expect(reconcileOutput().containsInOrder('Cleared', 'Date')).toBeTrue();
      expect(output().contains('Cleared')).toBeFalse();
      expect(output().contains('type="checkbox"')).toBeFalse();
    });

    it('enables the checkbox of an eligible row', () => {
      const page = reconcileOutput({ ticked: new Map([[1, true]]) });

      expect(page.contains('aria-label="Tick Salary" checked=""')).toBeTrue();
      expect(page.contains('aria-label="Tick Coffee"')).toBeTrue();
    });

    it('disables the checkbox of an ineligible row and dims it', () => {
      const page = reconcileOutput({ statement: { id: 4, statement_date: '2026-05-01' } });

      expect(page.containsInOrder('class="text-muted opacity-50"', 'Coffee')).toBeTrue();
      expect(page.containsInOrder('aria-label="Tick Coffee"', 'disabled=""')).toBeTrue();
    });

    it('does not dim an eligible row', () => {
      expect(reconcileOutput().containsInOrder('Salary', 'opacity-50')).toBeFalse();
    });

    it('has no checkbox on the opening row', () => {
      const page = reconcileOutput({}, { ledger: { transactions: [], opening: OPENING } });

      expect(page.containsTag('input')).toBeFalse();
      expect(page.contains('Opening balance')).toBeTrue();
    });

    it('calls the toggle handler from the checkbox', () => {
      handlers.reconcile = { onToggle: jasmine.createSpy('onToggle') };
      const tree = LedgerTableHelper.render(state({ reconcile: reconcileState() }), handlers);
      const [checkbox] = findAll(tree, (node) => node.props?.['aria-label'] === 'Tick Salary');

      checkbox.props.onChange();

      expect(handlers.reconcile.onToggle).toHaveBeenCalledWith(ROWS[1]);
    });

    it('hides the cleared and ticked rows when Show only uncleared is on', () => {
      const rows = [{ ...ROWS[0], reconciliation: { id: 1 } }, { ...ROWS[1], reconciliation: { id: 4 } }, { ...ROWS[0], id: 3, description: 'Rent', reconciliation: null }];
      const page = reconcileOutput({ onlyUncleared: true }, { ledger: { transactions: rows, opening: null } });

      expect(page.contains('Rent')).toBeTrue();
      expect(page.contains('Salary')).toBeFalse();
      expect(page.contains('Coffee')).toBeFalse();
    });
  });
});
