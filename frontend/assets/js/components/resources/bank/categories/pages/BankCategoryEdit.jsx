import NotFound from '../../../../common/notFound/NotFound.jsx';
import PermissionDenied from '../../../../common/PermissionDenied.jsx';
import useCategoryForm from './hooks/useCategoryForm.js';
import BankCategoryFormHelper from './helpers/BankCategoryFormHelper.jsx';

/**
 * Edit category page (`<ui>/bank/categories/:categoryId/edit`): name and kind, editable even
 * when archived. Only changed fields are sent. An unknown id shows Not-found. A role that may
 * not manage categories sees the permission message instead of the form.
 *
 * @returns {React.ReactElement} The rendered page.
 */
export default function BankCategoryEdit() {
  const {
    context, notFound, forbidden, cancelHref, state, handlers,
  } = useCategoryForm({ edit: true, idPrefix: 'bank-category-edit-' });

  if (notFound) {
    return <NotFound orgId={context.orgId ?? null} />;
  }

  if (forbidden) {
    return <PermissionDenied />;
  }

  return BankCategoryFormHelper.render(state, handlers, {
    heading: 'Edit category', submitLabel: 'Save', cancelHref,
  });
}
