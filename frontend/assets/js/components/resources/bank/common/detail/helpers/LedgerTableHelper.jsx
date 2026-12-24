import Table from 'react-bootstrap/cjs/Table.js';
import Button from 'react-bootstrap/cjs/Button.js';
import { formatMoney } from '../../amounts.js';
import { formatDate } from '../../dates.js';
import TickCellHelper from '../../reconciliation/helpers/TickCellHelper.jsx';
import { visibleRows } from '../../reconciliation/controllers/eligibility.js';
import ClearedMarker from '../../reconciliation/ClearedMarker.jsx';
import UnreconciledWarningBadge from '../../reconciliation/UnreconciledWarningBadge.jsx';
import TransferMarker from '../../transfers/TransferMarker.jsx';
import BillPaymentUndoHint from '../../transfers/BillPaymentUndoHint.jsx';
import { isBillPaymentPair, isPairLocked } from '../../transfers/controllers/transferRow.js';
import { canUnlinkRow } from '../../transfers/controllers/linkCandidates.js';
import TransferRowActionsHelper from '../../transfers/helpers/TransferRowActionsHelper.jsx';

/**
 * Render a transaction's notes, read-only, beneath its description.
 *
 * @param {string|null} notes - The notes.
 * @returns {React.ReactElement|null} The notes, or `null`.
 */
function renderNotes(notes) {
  if (!notes) {
    return null;
  }

  return <div className="small text-muted text-break" style={{ whiteSpace: 'pre-wrap' }}>{notes}</div>;
}

/**
 * Render a transaction's counterparty, read-only, beneath its description.
 *
 * @param {string|null} counterparty - The counterparty.
 * @returns {React.ReactElement|null} The counterparty, or `null`.
 */
function renderCounterparty(counterparty) {
  if (!counterparty) {
    return null;
  }

  return (
    <div className="small text-muted text-break" style={{ whiteSpace: 'pre-wrap' }}>
      {'Counterparty: '}
      {counterparty}
    </div>
  );
}

/**
 * Render a row's Delete button, offered only to a role that may delete, and never on a
 * pair-locked row (cleared, or linked to a cleared or archived counterpart). A linked
 * bill-payment row gets the "Undo the payment from the bill" hint instead, locked or not.
 *
 * @param {object} transaction - The ledger row.
 * @param {{canDelete: boolean, busy: boolean}} state - Table state.
 * @param {{onDeleteTransaction: Function}} handlers - Row handlers.
 * @returns {React.ReactElement|null} The button, the hint, or `null`.
 */
function renderDelete(transaction, { canDelete, busy }, handlers) {
  if (!canDelete) {
    return null;
  }

  if (isBillPaymentPair(transaction)) {
    return <BillPaymentUndoHint transaction={transaction} />;
  }

  if (isPairLocked(transaction)) {
    return null;
  }

  return (
    <Button size="sm" variant="link" className="text-danger" onClick={() => handlers.onDeleteTransaction(transaction)} disabled={busy}>
      Delete
    </Button>
  );
}

/**
 * Render a row's Edit button, hidden on a payment-generated row unless the caller's role may
 * edit payment transactions.
 *
 * @param {object} transaction - The ledger row (`payment_generated`).
 * @param {{canEditPaymentTransactions: boolean}} state - Table state.
 * @param {{onEdit: Function}} handlers - Row handlers.
 * @returns {React.ReactElement|null} The button, or `null`.
 */
function renderEdit(transaction, { canEditPaymentTransactions }, handlers) {
  if (transaction.payment_generated && !canEditPaymentTransactions) {
    return null;
  }

  return <Button size="sm" variant="link" onClick={() => handlers.onEdit(transaction)}>Edit</Button>;
}

/**
 * Render a row's writes: Edit, Delete and Link as transfer (hidden on an archived account).
 * Edit is offered on ordinary rows, and on payment-generated rows only to a role that may edit
 * payment transactions; Delete only to a role that may delete.
 *
 * @param {object} transaction - The ledger row.
 * @param {object} state - Table state.
 * @param {object} handlers - Row handlers.
 * @returns {React.ReactElement|null} The buttons, or `null` on an archived account.
 */
function renderWrites(transaction, state, handlers) {
  if (state.readOnly) {
    return null;
  }

  return (
    <>
      {renderEdit(transaction, state, handlers)}
      {renderDelete(transaction, state, handlers)}
      {TransferRowActionsHelper.renderLink(transaction, state, handlers)}
    </>
  );
}

/**
 * Whether the table has an actions column: always on an active account, and on an archived
 * one only when a writer may unlink one of the rows.
 *
 * @param {Array<object>} transactions - The shown rows.
 * @param {{readOnly: boolean, canWrite: boolean}} state - Table state.
 * @returns {boolean} True when the actions column is shown.
 */
function showsActions(transactions, state) {
  return !state.readOnly || Boolean(state.canWrite && transactions.some(canUnlinkRow));
}

/**
 * Render a row's actions cell: its writes, then **Unlink transfer** (see
 * `TransferRowActionsHelper`), also offered on an archived account.
 *
 * @param {object} transaction - The ledger row.
 * @param {object} state - Table state (with `actions`: whether the column is shown).
 * @param {object} handlers - Row handlers.
 * @returns {React.ReactElement|null} The actions cell, or `null` without an actions column.
 */
function renderActions(transaction, state, handlers) {
  if (!state.actions) {
    return null;
  }

  return (
    <td className="text-end text-nowrap">
      {renderWrites(transaction, state, handlers)}
      {TransferRowActionsHelper.renderUnlink(transaction, state, handlers)}
    </td>
  );
}

/**
 * The class of a transaction row: highlighted while edited, dimmed when ineligible in reconcile
 * mode.
 *
 * @param {object} transaction - The ledger row.
 * @param {object} state - Table state.
 * @param {boolean} editing - Whether the row is being edited.
 * @returns {string|undefined} The class.
 */
function rowClassName(transaction, state, editing) {
  if (editing) {
    return 'table-warning';
  }

  return state.reconcile ? TickCellHelper.rowClassName(transaction, state.reconcile) : undefined;
}

/**
 * Render one transaction row; the row being edited is highlighted.
 *
 * @param {object} transaction - The ledger row.
 * @param {object} state - Table state.
 * @param {object} handlers - Row handlers.
 * @returns {React.ReactElement} The row.
 */
function renderRow(transaction, state, handlers) {
  const editing = state.editingId === transaction.id;

  return (
    <tr key={transaction.id} className={rowClassName(transaction, state, editing)}>
      {state.reconcile ? TickCellHelper.render(transaction, state.reconcile, handlers.reconcile) : null}
      <td className="text-nowrap">{formatDate(transaction.date)}</td>
      <td className="text-break">
        {transaction.description}
        {renderCounterparty(transaction.counterparty)}
        {renderNotes(transaction.notes)}
        <ClearedMarker transaction={transaction} />
        <TransferMarker transaction={transaction} context={state.context} />
        <UnreconciledWarningBadge transaction={transaction} lastReconciledDate={state.ledger.last_reconciled_date} />
        {state.renderRowExtra ? state.renderRowExtra(transaction) : null}
      </td>
      <td className="text-end text-nowrap">{formatMoney(transaction.amount, state.currency)}</td>
      <td className="text-end text-nowrap">{formatMoney(transaction.balance, state.currency)}</td>
      {renderActions(transaction, state, handlers)}
    </tr>
  );
}

/**
 * Render the virtual opening row (last page only), muted and without actions.
 *
 * @param {object|null} opening - The ledger's `opening`.
 * @param {object} state - Table state.
 * @returns {React.ReactElement|null} The row, or `null`.
 */
function renderOpening(opening, state) {
  if (!opening) {
    return null;
  }

  return (
    <tr className="text-muted fst-italic">
      {state.reconcile ? TickCellHelper.renderEmpty() : null}
      <td className="text-nowrap">{formatDate(opening.date)}</td>
      <td>Opening balance</td>
      <td className="text-end text-nowrap">{formatMoney(opening.amount, state.currency)}</td>
      <td className="text-end text-nowrap">{formatMoney(opening.balance, state.currency)}</td>
      {state.actions ? <td /> : null}
    </tr>
  );
}

/**
 * Rendering helper for the ledger table.
 */
const LedgerTableHelper = {
  /**
   * Render the ledger: date, description (notes beneath), amount and running balance, newest
   * first as returned, with the opening row last on the last page. A page past the end shows
   * "No transactions on this page" with a link to page 1.
   *
   * @param {{ledger: object, context: object, currency: string, editingId: (number|null), readOnly: boolean,
   *   canWrite: boolean, busy: boolean, canDelete: boolean, canEditPaymentTransactions: boolean, page: number,
   *   firstPageHref: string, renderRowExtra: Function, reconcile: object}} state - Table state (`canDelete`:
   *   whether the caller's role may delete transactions; `canEditPaymentTransactions`: whether
   *   it may edit payment-generated ones; `canWrite`: whether it may link / unlink transfers, Unlink
   *   being offered also on an archived account); the optional `renderRowExtra(transaction)` adds content under a row's
   *   description (also on an archived account). A linked row shows the transfer marker, whose link
   *   keeps the owner `context`.
   * @param {{onEdit: Function, onDeleteTransaction: Function, onLinkTransfer: Function,
   *   onUnlinkTransfer: Function, reconcile: object}} handlers -
   *   Row handlers (`reconcile.onToggle` ticks a row). With `state.reconcile` (reconcile mode:
   *   `{ account, statement, ticked, onlyUncleared }`) a leading Cleared checkbox column is
   *   added, ineligible rows are dimmed and the opening row has no checkbox.
   * @returns {React.ReactElement} The rendered ledger.
   */
  render(state, handlers) {
    const { opening } = state.ledger;
    const transactions = state.reconcile
      ? visibleRows(state.ledger.transactions, state.reconcile, state.reconcile.onlyUncleared)
      : state.ledger.transactions;
    const rowState = { ...state, actions: showsActions(transactions, state) };

    if (transactions.length === 0 && !opening) {
      return (
        <p className="text-muted">
          No transactions on this page.
          {' '}
          <a href={state.firstPageHref}>Go to page 1</a>
        </p>
      );
    }

    return (
      <Table responsive size="sm">
        <thead>
          <tr>
            {state.reconcile ? TickCellHelper.renderHeader() : null}
            <th>Date</th>
            <th>Description</th>
            <th className="text-end">Amount</th>
            <th className="text-end">Balance</th>
            {rowState.actions ? <th aria-label="Actions" /> : null}
          </tr>
        </thead>
        <tbody>
          {transactions.map((transaction) => renderRow(transaction, rowState, handlers))}
          {renderOpening(opening, rowState)}
        </tbody>
      </Table>
    );
  },
};

export default LedgerTableHelper;
