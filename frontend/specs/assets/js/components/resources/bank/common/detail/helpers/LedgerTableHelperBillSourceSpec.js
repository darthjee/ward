import LedgerTableHelper from '../../../../../../../../../assets/js/components/resources/bank/common/detail/helpers/LedgerTableHelper.jsx';
import linkedRow from '../../../../../../../../support/linkedRow.js';
import { renderedOutput } from '../../../../../../../../support/renderedOutput.js';

const HREF = '#/bank/bills/31/history';
const BILL = {
  kind: 'provider_bill', id: 31, description: 'Internet', due_date: '2026-11-08',
};
const ROW = {
  id: 2, date: '2026-05-02', amount: '-12.50', description: 'Coffee', notes: 'beans', balance: '87.50', payment_generated: false,
};

describe('LedgerTableHelper with bill-produced rows', () => {
  let handlers;

  beforeEach(() => {
    handlers = { onEdit: jasmine.createSpy('onEdit'), onDeleteTransaction: jasmine.createSpy('onDeleteTransaction') };
  });

  function output(transactions, overrides = {}, opening = null) {
    return renderedOutput(LedgerTableHelper.render({
      ledger: { transactions, opening },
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

  function billRow(attrs = {}) {
    return {
      ...ROW, payment_generated: true, bill: BILL, ...attrs,
    };
  }

  it('shows the marker between the description and the notes, keeping the actions', () => {
    const page = output([billRow()]);

    expect(page.containsInOrder('Coffee', 'Bill: Internet', 'beans', 'Edit', 'Delete')).toBeTrue();
  });

  it('shows the same source on payment, withdrawal and charge rows', () => {
    const page = output([
      billRow({ id: 1, description: 'Payment' }),
      billRow({ id: 2, description: 'Withdrawal' }),
      billRow({ id: 3, description: 'Charge' }),
    ]);

    expect(page.containsInOrder('Payment', HREF, 'Withdrawal', HREF, 'Charge', HREF)).toBeTrue();
  });

  it('keeps the other markers of the row', () => {
    const page = output([linkedRow({}, { bill: BILL, payment_generated: true })], {
      ledger: {
        transactions: [linkedRow({}, { bill: BILL, payment_generated: true })], opening: null, last_reconciled_date: '2026-03-31',
      },
    });

    expect(page.containsInOrder(HREF, '⇄ Savings', 'Not on reconciled statement')).toBeTrue();
  });

  [['ordinary', ROW], ['null bill', { ...ROW, bill: null }]].forEach(([label, row]) => {
    it(`shows no marker on an ${label} row`, () => {
      expect(output([row]).contains('Bill:')).toBeFalse();
    });
  });

  it('shows no marker on the opening row', () => {
    const page = output([], {}, { date: '2026-01-01', amount: '100.00', balance: '100.00' });

    expect(page.contains('Opening balance')).toBeTrue();
    expect(page.contains('Bill:')).toBeFalse();
  });

  it('keeps the marker on an archived account', () => {
    expect(output([billRow()], { readOnly: true }).containsAttribute('href', HREF)).toBeTrue();
  });

  it('keeps the marker in reconcile mode', () => {
    handlers.reconcile = { onToggle: jasmine.createSpy('onToggle') };
    const page = output([billRow()], {
      reconcile: {
        account: { opening_date: '2026-01-01' }, statement: { id: 4, statement_date: '2026-05-03' }, ticked: new Map(), onlyUncleared: false,
      },
    });

    expect(page.containsInOrder('aria-label="Tick Coffee"', HREF)).toBeTrue();
  });

  it('links within the organization context', () => {
    const page = output([billRow()], { context: { kind: 'organization', orgId: 5 } });

    expect(page.containsAttribute('href', '#/orgs/5/bank/bills/31/history')).toBeTrue();
  });
});
