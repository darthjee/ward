import BankErrorAlert from '../../BankErrorAlert.jsx';
import BankPagination from '../../BankPagination.jsx';
import { localToday } from '../../dates.js';
import LedgerFormHelper from './LedgerFormHelper.jsx';
import LedgerTableHelper from './LedgerTableHelper.jsx';
import { contextHash } from '../../../../../../utils/context/ownerContext.js';
import { ledgerPageHref } from '../ledgerPageHref.js';
import StatementsHistory from '../../reconciliation/StatementsHistory.jsx';
import ReconcileSectionHelper from '../../reconciliation/helpers/ReconcileSectionHelper.jsx';
import { ledgerReconcile } from '../../reconciliation/helpers/reconcileLayout.js';
import TransferForm from '../../transfers/TransferForm.jsx';
import { canTransfer } from '../../transfers/canTransfer.js';
import LinkTransferModal from '../../transfers/LinkTransferModal.jsx';
import DetailConfirmHelper from './DetailConfirmHelper.jsx';
import LedgerFilterBar from '../LedgerFilterBar.jsx';
import { hasActiveFilters } from '../../pageQuery.js';

/**
 * Render a section slot, or nothing when the section has none.
 *
 * @param {Function|undefined} slot - Renders the slot from the account, the handlers and the
 *   page state.
 * @param {object} account - The loaded account.
 * @param {object} handlers - Page handlers.
 * @param {object} state - Page state.
 * @returns {React.ReactNode} The slot content, or `null`.
 */
function renderSlot(slot, account, handlers, state) {
  return slot ? slot(account, handlers, state) : null;
}

/**
 * Render the inline form row, hidden on an archived account.
 *
 * @param {boolean} readOnly - Whether the account is archived.
 * @param {object} form - The form state.
 * @param {object} handlers - Form handlers.
 * @param {Array<object>|null} categories - The context's categories (`null` while unavailable).
 * @returns {React.ReactElement|null} The form, or `null`.
 */
function renderForm(readOnly, form, handlers, categories) {
  if (readOnly) {
    return null;
  }

  return LedgerFormHelper.render({
    form, categories, today: localToday(), idPrefix: 'ledger-',
  }, handlers);
}

/**
 * Bind the section's optional per-row slot to the page handlers and state.
 *
 * @param {Function|undefined} slot - `renderRowExtra(transaction, handlers, state)`.
 * @param {object} handlers - Page handlers.
 * @param {object} state - Page state.
 * @returns {Function|undefined} The table's `renderRowExtra(transaction)`, or `undefined`.
 */
function bindRowExtra(slot, handlers, state) {
  return slot ? (transaction) => slot(transaction, handlers, state) : undefined;
}

/**
 * Run after a statement was undone: leave the reconcile mode and reload the account and ledger
 * (the rows unlock and the header picks up the reopened statement).
 *
 * @param {{reconcile: {onReset: Function}, onRetryLoad: Function}} handlers - Page handlers.
 * @returns {void} Nothing.
 */
function onHistoryUndone(handlers) {
  handlers.reconcile.onReset();
  handlers.onRetryLoad();
}

/**
 * Render the ledger filter bar, keyed so its pending work never crosses contexts or accounts.
 *
 * @param {object} state - Page state.
 * @param {object} handlers - Page handlers.
 * @returns {React.ReactElement} The bar.
 */
function renderFilterBar(state, handlers) {
  const { context, accountId, filters } = state;

  return (
    <LedgerFilterBar
      key={`${context.kind}-${context.orgId ?? ''}-${accountId}`}
      filters={filters}
      onChange={handlers.onFiltersChange}
    />
  );
}

/**
 * Render the loaded page: header, alert, the section's shortcuts, ledger form, table,
 * pagination and the section's block after the ledger.
 *
 * @param {object} state - Page state (with `data` loaded).
 * @param {object} handlers - Page handlers.
 * @param {object} options - Section options (see `AccountDetailHelper.render`).
 * @returns {React.ReactElement} The page body.
 */
function renderLoaded(state, handlers, options) {
  const { account, ledger } = state.data;
  const readOnly = Boolean(account.archived_at);
  const hrefFor = (page) => ledgerPageHref(
    state.context, options.base, state.accountId, page, state.filters,
  );

  return (
    <>
      {options.renderHeader({
        account,
        // The count is of matching rows: a filtered account may have transactions out of view.
        hasTransactions: hasActiveFilters(state.filters) || ledger.pagination.total_count > 0,
        actionPending: state.actionPending,
        context: state.context,
        canManageAccounts: state.canManageAccounts,
        canDelete: state.canDelete,
        reconcile: state.reconcile,
      }, handlers)}
      {renderSlot(options.renderAfterHeader, account, handlers, state)}
      {ReconcileSectionHelper.render({
        account, today: localToday(), rows: ledger.transactions, reconcile: state.reconcile,
      }, handlers.reconcile)}
      <BankErrorAlert error={state.error} onRetry={handlers.onRetry} onDismiss={handlers.onDismiss} />
      {renderFilterBar(state, handlers)}
      <h2 className="h4 mt-4">Ledger</h2>
      {renderSlot(options.renderShortcuts, account, handlers, state)}
      {canTransfer(account, state) && <TransferForm context={state.context} account={account} reload={handlers.onRetryLoad} />}
      {renderForm(readOnly, state.form, handlers, state.categories)}
      {LedgerTableHelper.render({
        ledger,
        categories: state.categories,
        context: state.context,
        currency: account.currency,
        editingId: state.form.editing?.id ?? null,
        readOnly,
        canWrite: state.canWrite,
        noLink: account.type === 'credit_card',
        busy: Boolean(state.actionPending),
        canDelete: state.canDelete,
        canEditPaymentTransactions: state.canEditPaymentTransactions,
        page: state.page,
        firstPageHref: hrefFor(1),
        renderRowExtra: bindRowExtra(options.renderRowExtra, handlers, state),
        reconcile: ledgerReconcile(state.reconcile, account),
      }, handlers)}
      <BankPagination
        page={state.page}
        totalPages={ledger.pagination.total_pages}
        hrefFor={hrefFor}
        onNavigate={handlers.onNavigate}
      />
      {renderSlot(options.renderAfterLedger, account, handlers, state)}
      <StatementsHistory
        context={state.context}
        account={account}
        historyVersion={state.reconcile?.historyVersion ?? 0}
        onUndone={() => onHistoryUndone(handlers)}
      />
      {DetailConfirmHelper.render(state.confirmation, state, handlers)}
      <LinkTransferModal
        context={state.context}
        account={account}
        row={state.linkRow}
        onClose={handlers.onCloseLink}
        onLinked={handlers.onLinked}
      />
    </>
  );
}

/**
 * Render the body: the loaded page, or a loading notice. A first load refused as invalid (e.g. a
 * bookmarked reversed date range) keeps the filter bar, so the values can be corrected.
 *
 * @param {object} state - Page state.
 * @param {object} handlers - Page handlers.
 * @param {object} options - Section options.
 * @returns {React.ReactElement|null} The body.
 */
function renderBody(state, handlers, options) {
  if (state.data) {
    return renderLoaded(state, handlers, options);
  }

  if (!state.loadError) {
    return <p className="text-muted">Loading…</p>;
  }

  return state.loadError.kind === 'validation' ? renderFilterBar(state, handlers) : null;
}

/**
 * Rendering helper composing the detail page shared by every account section (Accounts,
 * Debts, Investments, Providers, Credit cards).
 */
const AccountDetailHelper = {
  /**
   * Render an account detail page with its ledger: the back link to the section list, the
   * section's header, the alert, the ledger filter bar, the optional shortcuts and
   * the Transfer row (see `canTransfer`; neither it nor **Link as transfer** on a card) above the inline form, the ledger table, the pagination, the confirmation
   * (see `DetailConfirmHelper`) and the **Link as transfer** picker of `linkRow`.
   *
   * @param {{context: object, accountId: (number|string), page: number,
   *   filters: ({q: string, dateFrom: string, dateTo: string}|undefined),
   *   data: ({account: object, ledger: object}|null), loadError: (object|null),
   *   error: (object|null), form: object, actionPending: (string|null),
   *   confirmation: (object|null), linkRow: (object|null),
   *   categories: (Array<object>|null|undefined), canManageAccounts: boolean, canDelete: boolean,
   *   canWrite: boolean, canEditPaymentTransactions: boolean, reconcile: object}} state -
   *   Page state, including the caller's permissions.
   * @param {object} handlers - Page handlers (see `buildDetailHandlers`).
   * @param {{base: string, backLabel: string, renderHeader: Function,
   *   renderShortcuts: Function, renderRowExtra: Function, renderAfterHeader: Function,
   *   renderAfterLedger: Function}} options - The section base path,
   *   the back link label, the header renderer (called with `{ account, hasTransactions,
   *   actionPending, context, canManageAccounts, canDelete }` and the handlers), the optional shortcuts renderer (called
   *   with the account, the handlers and the page state, which may carry section extras),
   *   the optional block after the header (called like the shortcuts; e.g. the provider's
   *   Bills), the optional per-row renderer (called with the transaction, the handlers and the page
   *   state; rendered under the description, also on an archived account) and the optional
   *   block after the ledger (called with the account, the handlers and the page state, e.g.
   *   the Bill history).
   * @returns {React.ReactElement} The rendered page.
   */
  render(state, handlers, options) {
    return (
      <div className="container mt-4">
        <p className="mb-2">
          <a href={contextHash(state.context, options.base)}>{`← ${options.backLabel}`}</a>
        </p>
        <BankErrorAlert error={state.loadError} onRetry={handlers.onRetryLoad} />
        {renderBody(state, handlers, options)}
      </div>
    );
  },
};

export default AccountDetailHelper;
