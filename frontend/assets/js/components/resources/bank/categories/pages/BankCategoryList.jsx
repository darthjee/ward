import NotFound from '../../../../common/notFound/NotFound.jsx';
import useCategoryList from './hooks/useCategoryList.js';
import BankCategoryListHelper from './helpers/BankCategoryListHelper.jsx';

/**
 * Categories list page (`<ui>/bank/categories`): the context's transaction categories, in the
 * server's order (by name), with a *Show archived* toggle. A `404` (non-member organization)
 * shows the Not-found view; a network / 5xx failure shows an alert with Retry.
 *
 * @returns {React.ReactElement} The rendered page.
 */
export default function BankCategoryList() {
  const {
    context, categories, loadError, actionError, archived, notFound, canManageAccounts,
    canDelete, pending, confirm, handlers,
  } = useCategoryList();

  if (notFound) {
    return <NotFound orgId={context.orgId ?? null} />;
  }

  return BankCategoryListHelper.render({
    categories, loadError, actionError, archived, context, canManageAccounts, canDelete,
    pending, confirm,
  }, handlers);
}
