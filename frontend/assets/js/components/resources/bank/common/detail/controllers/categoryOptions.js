/**
 * List the categories the picker offers.
 *
 * @description The non-archived categories, plus the edited row's own category when it is
 * archived. The list order (by name) is kept.
 * @param {Array<object>|null} categories - All the context's categories (archived included).
 * @param {object|null} [editing] - The transaction being edited, or `null` on a create.
 * @returns {Array<object>} The offered categories.
 */
export function offeredCategories(categories, editing = null) {
  return (categories ?? []).filter(
    (category) => !category.archived_at || category.id === editing?.category_id,
  );
}

/**
 * Resolve the picker's value to a category id.
 *
 * @param {Array<object>|null} categories - All the context's categories.
 * @param {object|null} editing - The transaction being edited, or `null` on a create.
 * @param {string} value - The picker's value (`''` for none).
 * @returns {number|null} The id when the value matches an offered category, else `null`.
 */
export function pickedCategoryId(categories, editing, value) {
  const picked = offeredCategories(categories, editing)
    .find((category) => String(category.id) === String(value));

  return picked ? Number(picked.id) : null;
}

/**
 * Build the text shown for a category.
 *
 * @param {object} category - The category.
 * @returns {string} The name, or `<name> (archived)`.
 */
export function categoryLabel(category) {
  return category.archived_at ? `${category.name} (archived)` : category.name;
}
