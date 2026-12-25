import NotFound from '../../../../common/notFound/NotFound.jsx';
import PermissionDenied from '../../../../common/PermissionDenied.jsx';
import useCategoryForm from './hooks/useCategoryForm.js';
import BankCategoryFormHelper from './helpers/BankCategoryFormHelper.jsx';

/**
 * New category page (`<ui>/bank/categories/new`): name and kind, with no kind preselected.
 * Saving goes back to the list. A role that may not manage categories sees the permission
 * message instead of the form.
 *
 * @returns {React.ReactElement} The rendered page.
 */
export default function BankCategoryNew() {
  const {
    context, notFound, forbidden, cancelHref, state, handlers,
  } = useCategoryForm({ edit: false, idPrefix: 'bank-category-new-' });

  if (notFound) {
    return <NotFound orgId={context.orgId ?? null} />;
  }

  if (forbidden) {
    return <PermissionDenied />;
  }

  return BankCategoryFormHelper.render(state, handlers, {
    heading: 'New category', submitLabel: 'Create', cancelHref,
  });
}
