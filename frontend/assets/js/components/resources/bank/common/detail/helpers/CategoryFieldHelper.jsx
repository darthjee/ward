import { kindLabel } from '../../../categories/common/categoryLabels.js';
import { categoryLabel, offeredCategories, pickedCategoryId } from '../controllers/categoryOptions.js';

export const CATEGORIES_UNAVAILABLE_HINT = 'Categories unavailable.';

/** Order of the option groups in the picker. */
const GROUP_KINDS = ['expense', 'income'];

/**
 * Render the option group of one kind.
 *
 * @param {string} kind - `'expense'` or `'income'`.
 * @param {Array<object>} offered - The offered categories.
 * @returns {React.ReactElement|null} The group, or `null` when it has no options.
 */
function renderGroup(kind, offered) {
  const categories = offered.filter((category) => category.kind === kind);

  if (!categories.length) {
    return null;
  }

  return (
    <optgroup key={kind} label={kindLabel(kind)}>
      {categories.map((category) => (
        <option key={category.id} value={String(category.id)}>{categoryLabel(category)}</option>
      ))}
    </optgroup>
  );
}

/**
 * Rendering helper for the category picker of the ledger's inline form.
 */
const CategoryFieldHelper = {
  /**
   * Render the category picker, revealed by the Category toggle. Both kinds are offered whatever
   * the Out / In direction. A picked category that is no longer offered shows **No category**;
   * while the list is unavailable the field is disabled.
   *
   * @param {{form: object, categories: (Array<object>|null|undefined), idPrefix: string}} state -
   *   The form state, the context's categories (`null` while unavailable) and the id prefix.
   * @param {Function} onChange - Change handler (reads the select's `name`).
   * @returns {React.ReactElement|null} The field, or `null` while hidden.
   */
  render(state, onChange) {
    const { form, categories = null, idPrefix } = state;

    if (!form.categoryOpen) {
      return null;
    }

    const id = `${idPrefix}categoryId`;
    const offered = offeredCategories(categories, form.editing);
    const picked = pickedCategoryId(categories, form.editing, form.values.categoryId);

    return (
      <div className="row mt-2">
        <div className="col-md">
          <label className="form-label small" htmlFor={id}>Category</label>
          <select
            id={id}
            name="categoryId"
            className="form-select form-select-sm"
            value={String(picked ?? '')}
            disabled={!categories}
            onChange={onChange}
          >
            <option value="">No category</option>
            {GROUP_KINDS.map((kind) => renderGroup(kind, offered))}
          </select>
          {!categories && <div className="form-text">{CATEGORIES_UNAVAILABLE_HINT}</div>}
        </div>
      </div>
    );
  },
};

export default CategoryFieldHelper;
