import LedgerTableHelper from '../../../../../../../../../assets/js/components/resources/bank/common/detail/helpers/LedgerTableHelper.jsx';
import linkedRow from '../../../../../../../../support/linkedRow.js';
import { renderedOutput } from '../../../../../../../../support/renderedOutput.js';

const COFFEE = {
  id: 2, date: '2026-05-02', amount: '-12.50', description: 'Coffee', notes: 'beans', balance: '87.50', payment_generated: false,
};

describe('LedgerTableHelper with linked rows', () => {
  const FINISHED = { id: 1, status: 'finished', statement_date: '2026-03-31' };
  let handlers;

  beforeEach(() => {
    handlers = { onEdit: jasmine.createSpy('onEdit'), onDeleteTransaction: jasmine.createSpy('onDeleteTransaction') };
  });

  function linkedOutput(row, overrides = {}) {
    return renderedOutput(LedgerTableHelper.render({
      ledger: { transactions: [row], opening: null },
      context: { kind: 'personal' },
      currency: 'BRL',
      editingId: null,
      readOnly: false,
      busy: false,
      canDelete: true,
      canEditPaymentTransactions: true,
      page: 1,
      firstPageHref: '#/bank/accounts/12?page=1',
      ...overrides,
    }, handlers));
  }

  it('shows the marker between the cleared and the unreconciled badges', () => {
    const cleared = linkedOutput(linkedRow({}, { reconciliation: FINISHED }));
    const unreconciled = linkedOutput(linkedRow(), {
      ledger: { transactions: [linkedRow()], opening: null, last_reconciled_date: '2026-03-31' },
    });

    expect(cleared.containsInOrder('Rainy day', 'cleared', '⇄ Savings')).toBeTrue();
    expect(unreconciled.containsInOrder('Rainy day', '⇄ Savings', 'Not on reconciled statement')).toBeTrue();
  });

  it('offers Edit and Delete on an open pair', () => {
    const page = linkedOutput(linkedRow());

    expect(page.containsInOrder('Edit', 'Delete')).toBeTrue();
  });

  [['cleared', { cleared: true }], ['archived', { account_archived: true }]].forEach(([label, counterpart]) => {
    it(`hides Delete but keeps Edit when the counterpart is ${label}`, () => {
      const page = linkedOutput(linkedRow(counterpart));

      expect(page.contains('Delete')).toBeFalse();
      expect(page.contains('Edit')).toBeTrue();
    });
  });

  it('keeps the marker and its link on an archived account', () => {
    const page = linkedOutput(linkedRow(), { readOnly: true });

    expect(page.containsAttribute('href', '#/bank/accounts/2?page=1')).toBeTrue();
  });

  it('keeps the marker in reconcile mode', () => {
    handlers.reconcile = { onToggle: jasmine.createSpy('onToggle') };
    const page = linkedOutput(linkedRow({ cleared: true }), {
      reconcile: {
        account: { opening_date: '2026-01-01' }, statement: { id: 4, statement_date: '2026-05-01' }, ticked: new Map(), onlyUncleared: false,
      },
    });

    expect(page.containsInOrder('aria-label="Tick Rainy day"', '⇄ Savings')).toBeTrue();
  });

  [['a null transfer', { transfer: null }], ['no transfer field', {}]].forEach(([label, attrs]) => {
    it(`leaves a row with ${label} unchanged`, () => {
      const page = linkedOutput({ ...COFFEE, ...attrs });

      expect(page.contains('⇄')).toBeFalse();
      expect(page.containsInOrder('Coffee', 'Edit', 'Delete')).toBeTrue();
    });
  });
});
