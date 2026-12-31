import { useMemo, useState } from 'react';
import useOwnerContext from '../../../../../common/ownerContext/hooks/useOwnerContext.js';
import useCan from '../../../../../common/ownerContext/hooks/useCan.js';
import { ACTIONS } from '../../../../../../utils/permissions/orgPermissions.js';
import useAccountLedger from './useAccountLedger.js';
import useReconcile from '../../reconciliation/hooks/useReconcile.js';
import useLedgerForm from './useLedgerForm.js';
import useLedgerCategories from './useLedgerCategories.js';
import BankAccountDetailController from '../controllers/BankAccountDetailController.js';
import LedgerFormController from '../controllers/LedgerFormController.js';
import { buildDetailHandlers } from '../controllers/detailHandlers.js';
import { ledgerPageHref } from '../ledgerPageHref.js';
import Router from '../../../../../../utils/routing/Router.js';
import { currentHash, navigate } from '../../currentHash.js';
import { filtersFromHash, pageFromHash } from '../../pageQuery.js';

/**
 * State and handlers of an account detail page (`<ui><base>/:accountId[?page=N&q=&date_from=&date_to=]`), shared by
 * the Accounts, Debts and Investments sections.
 *
 * @description The owner context and the account id are captured on mount (the page is
 * remounted on a context change, see AppHelper); the ledger page and filters live in the hash
 * query, so reload / back / forward keep them; `handlers.onFiltersChange` goes to page 1 of the
 * new filters. Deleting the account returns to the section list and a
 * create on another page goes to `<base>/:accountId?page=1`, keeping the filters. An account of another type is
 * redirected to its own section (see `guardAccountType`). `reload` and `ledgerForm` let a
 * section add its own page pieces (e.g. Investments' Update value form, which posts directly,
 * asks before discarding the inline form's unsaved changes and reloads); `setError` lets them
 * report into the page alert (e.g. Providers' Mark as unsent). The context's categories are
 * loaded alongside the ledger (see `useLedgerCategories`) without ever blocking it.
 * @param {string} base - The section base path (e.g. `'/bank/accounts'`, `'/bank/debts'`).
 * @returns {{context: object, notFound: boolean, state: object, handlers: object,
 *   reload: Function, setError: Function, ledgerForm: {form: object, actions: object}}} The
 *   owner context, whether to show Not-found, the helper state (`context`, `accountId`,
 *   `page`, `filters`, `data`, `loadError`, `error`, `form`, `actionPending`, `confirmation`, the row
 *   being linked as a transfer (`linkRow`, `null` while the picker is closed), the
 *   `categories` (`null` while unavailable), and the
 *   caller's `canManageAccounts` / `canDelete` / `canWrite` / `canEditPaymentTransactions`
 *   permissions), every handler (see `buildDetailHandlers`), the account + ledger reload, the page alert's error
 *   setter and the inline form's state and actions.
 */
export default function useAccountDetail(base) {
  const { context: routeContext } = useOwnerContext();
  const [context] = useState(routeContext);
  const [accountId] = useState(() => Router.extractContextParams(`${base}/:accountId`, currentHash()).accountId);
  const page = pageFromHash(currentHash());
  const filters = filtersFromHash(currentHash());
  const { q, dateFrom, dateTo } = filters;
  const ledger = useAccountLedger(context, accountId, page, base, filters);
  const { reload, setNotFound } = ledger;
  const { form, actions } = useLedgerForm();
  const { categories, reload: reloadCategories } = useLedgerCategories(context, page, ledger.attempt, filters);
  const [actionPending, setActionPending] = useState(null);
  const [error, setError] = useState(null);
  const [confirmation, setConfirmation] = useState(null);
  const [linkRow, setLinkRow] = useState(null);
  const canManageAccounts = useCan(ACTIONS.MANAGE_ACCOUNTS);
  const canDelete = useCan(ACTIONS.DELETE);
  const canWrite = useCan(ACTIONS.WRITE);
  const canEditPaymentTransactions = useCan(ACTIONS.EDIT_PAYMENT_TRANSACTION);
  const detailController = useMemo(() => new BankAccountDetailController({
    context,
    accountId,
    setPending: setActionPending,
    setError,
    setConfirm: setConfirmation,
    reload,
    onNotFound: () => setNotFound(true),
    listPath: base,
  }), [context, accountId, reload, setNotFound, base]);
  const ledgerController = useMemo(() => new LedgerFormController({
    context,
    accountId,
    update: actions.update,
    reset: actions.reset,
    setError,
    reload,
    reloadCategories,
    goToFirstPage: () => navigate(
      ledgerPageHref(context, base, accountId, 1, { q, dateFrom, dateTo }),
    ),
  }), [context, accountId, actions, reload, reloadCategories, base, q, dateFrom, dateTo]);

  const { reconcile, reconcileHandlers } = useReconcile({
    context, accountId, account: ledger.data?.account, reload,
  });

  const handlers = buildDetailHandlers({
    form,
    actions,
    ledgerController,
    detailController,
    currency: ledger.data?.account.currency,
    accountName: ledger.data?.account.name,
    page,
    categories,
    confirmation,
    setConfirmation,
    setLinkRow,
    error,
    setError,
    reload,
  });

  const onFiltersChange = (next) => navigate(
    ledgerPageHref(context, base, accountId, 1, next),
  );

  return {
    context,
    notFound: ledger.notFound,
    state: {
      context,
      accountId,
      page,
      filters,
      data: ledger.data,
      loadError: ledger.loadError,
      error,
      form,
      actionPending,
      confirmation,
      linkRow,
      categories,
      canManageAccounts,
      canDelete,
      canWrite,
      canEditPaymentTransactions,
      reconcile,
    },
    handlers: { ...handlers, onFiltersChange, reconcile: reconcileHandlers },
    reload,
    setError,
    ledgerForm: { form, actions },
  };
}
