import Table from 'react-bootstrap/cjs/Table.js';
import BankErrorAlert from '../../../common/BankErrorAlert.jsx';
import ArchivedBadge from '../../../common/list/ArchivedBadge.jsx';
import AccountListHeader from '../../../common/list/AccountListHeader.jsx';
import EmptyAccountList from '../../../common/list/EmptyAccountList.jsx';
import { CATEGORIES_BASE } from '../../../common/sections.js';
import { contextHash } from '../../../../../../utils/context/ownerContext.js';
import { kindLabel } from '../../common/categoryLabels.js';

/**
 * Render one category row (rows are not links: there is no detail page).
 *
 * @param {object} category - The category.
 * @returns {React.ReactElement} The row.
 */
function renderRow(category) {
  return (
    <tr key={category.id} className={category.archived_at ? 'text-muted' : ''}>
      <td className="text-break">
        {category.name}
        <ArchivedBadge account={category} />
      </td>
      <td>{kindLabel(category.kind)}</td>
    </tr>
  );
}

/**
 * Render the categories table, or the empty state.
 *
 * @param {object} state - Page state.
 * @returns {React.ReactElement} The table or the empty state.
 */
function renderCategories({ categories, context, canManageAccounts }) {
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
        </tr>
      </thead>
      <tbody>{categories.map((category) => renderRow(category))}</tbody>
    </Table>
  );
}

/**
 * Render the body: the categories once loaded, a loading notice otherwise.
 *
 * @param {object} state - Page state.
 * @returns {React.ReactElement|null} The body.
 */
function renderBody(state) {
  if (state.categories) {
    return renderCategories(state);
  }

  return state.loadError ? null : <p className="text-muted">Loading…</p>;
}

/**
 * Rendering helper for the categories list page.
 */
const BankCategoryListHelper = {
  /**
   * Render the categories list: the header with the *Show archived* toggle and **New
   * category**, the action and load error alerts and the table.
   *
   * @param {{categories: (Array<object>|null), loadError: (object|null),
   *   actionError: (object|null), archived: boolean, context: object,
   *   canManageAccounts: boolean}} state - Page state.
   * @param {{onRetry: Function, onDismiss: Function, onDismissAction: Function}} handlers -
   *   Alert handlers.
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
        <BankErrorAlert error={state.actionError} onDismiss={handlers.onDismissAction} />
        <BankErrorAlert error={state.loadError} onRetry={handlers.onRetry} onDismiss={handlers.onDismiss} />
        {renderBody(state)}
      </div>
    );
  },
};

export default BankCategoryListHelper;
