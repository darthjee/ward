import Table from 'react-bootstrap/cjs/Table.js';
import ConfirmModal from '../../../common/ConfirmModal.jsx';
import BankErrorAlert from '../../../common/BankErrorAlert.jsx';
import ArchivedBadge from '../../../common/list/ArchivedBadge.jsx';
import AccountListHeader from '../../../common/list/AccountListHeader.jsx';
import EmptyAccountList from '../../../common/list/EmptyAccountList.jsx';
import { CATEGORIES_BASE } from '../../../common/sections.js';
import { contextHash } from '../../../../../../utils/context/ownerContext.js';
import { kindLabel } from '../../common/categoryLabels.js';
import CategoryRowActions from '../../common/CategoryRowActions.jsx';

/**
 * Whether the caller's role offers any row action (the actions column is omitted otherwise).
 *
 * @param {{canManageAccounts: boolean, canDelete: boolean}} state - The caller's permissions.
 * @param {boolean} state.canManageAccounts - Whether Edit and Archive / Unarchive are offered.
 * @param {boolean} state.canDelete - Whether Delete is offered.
 * @returns {boolean} `true` when rows carry actions.
 */
function hasActions({ canManageAccounts, canDelete }) {
  return canManageAccounts || canDelete;
}

/**
 * Render one category row (rows are not links: there is no detail page).
 *
 * @param {object} category - The category.
 * @param {object} state - Page state.
 * @param {object} handlers - Row action handlers.
 * @returns {React.ReactElement} The row.
 */
function renderRow(category, state, handlers) {
  return (
    <tr key={category.id} className={category.archived_at ? 'text-muted' : ''}>
      <td className="text-break">
        {category.name}
        <ArchivedBadge account={category} />
      </td>
      <td>{kindLabel(category.kind)}</td>
      {hasActions(state) && (
        <td>
          <CategoryRowActions
            category={category}
            context={state.context}
            canManage={state.canManageAccounts}
            canDelete={state.canDelete}
            pending={state.pending}
            handlers={handlers}
          />
        </td>
      )}
    </tr>
  );
}

/**
 * Render the categories table, or the empty state.
 *
 * @param {object} state - Page state.
 * @param {object} handlers - Row action handlers.
 * @returns {React.ReactElement} The table or the empty state.
 */
function renderCategories(state, handlers) {
  const { categories, context, canManageAccounts } = state;

  if (categories.length === 0) {
    return (
      <EmptyAccountList
        message="No categories yet"
        href={canManageAccounts ? contextHash(context, `${CATEGORIES_BASE}/new`) : null}
        label="Create a category"
      />
    );
  }

  return (
    <Table hover responsive>
      <thead>
        <tr>
          <th>Name</th>
          <th>Kind</th>
          {hasActions(state) && <th className="text-end">Actions</th>}
        </tr>
      </thead>
      <tbody>{categories.map((category) => renderRow(category, state, handlers))}</tbody>
    </Table>
  );
}

/**
 * Render the body: the categories once loaded, a loading notice otherwise.
 *
 * @param {object} state - Page state.
 * @param {object} handlers - Row action handlers.
 * @returns {React.ReactElement|null} The body.
 */
function renderBody(state, handlers) {
  if (state.categories) {
    return renderCategories(state, handlers);
  }

  return state.loadError ? null : <p className="text-muted">Loading…</p>;
}

/**
 * Render the delete confirmation, open while a category awaits it.
 *
 * @param {{confirm: (object|null), pending: boolean}} state - Page state.
 * @param {object|null} state.confirm - The category awaiting confirmation.
 * @param {boolean} state.pending - Whether the delete is in flight.
 * @param {object} handlers - `onConfirmDelete` / `onCancelDelete`.
 * @returns {React.ReactElement} The modal.
 */
function renderConfirm({ confirm, pending }, handlers) {
  return (
    <ConfirmModal
      show={Boolean(confirm)}
      title="Delete category"
      pending={pending}
      onConfirm={handlers.onConfirmDelete}
      onCancel={handlers.onCancelDelete}
    >
      {confirm ? `Delete the category “${confirm.name}”? This cannot be undone.` : null}
    </ConfirmModal>
  );
}

/**
 * Rendering helper for the categories list page.
 */
const BankCategoryListHelper = {
  /**
   * Render the categories list: the header with the *Show archived* toggle and **New
   * category**, the action and load error alerts, the table with its row actions and the delete
   * confirmation.
   *
   * @param {{categories: (Array<object>|null), loadError: (object|null),
   *   actionError: (object|null), archived: boolean, context: object,
   *   canManageAccounts: boolean, canDelete: boolean, pending: boolean,
   *   confirm: (object|null)}} state - Page state.
   * @param {object} handlers - Alert, row action and confirmation handlers.
   * @returns {React.ReactElement} The rendered page.
   */
  render(state, handlers) {
    return (
      <div className="container mt-4">
        <AccountListHeader
          title="Categories"
          base={CATEGORIES_BASE}
          context={state.context}
          archived={state.archived}
          canCreate={state.canManageAccounts}
          newLabel="New category"
        />
        <BankErrorAlert
          error={state.actionError}
          onRetry={state.actionError?.retry ? handlers.onRetryAction : undefined}
          onDismiss={handlers.onDismissAction}
        />
        <BankErrorAlert error={state.loadError} onRetry={handlers.onRetry} onDismiss={handlers.onDismiss} />
        {renderBody(state, handlers)}
        {renderConfirm(state, handlers)}
      </div>
    );
  },
};

export default BankCategoryListHelper;
