/** Display label of each category kind. */
export const KIND_LABELS = new Map([
  ['income', 'Income'],
  ['expense', 'Expense'],
]);

/** The kind select options, as `[value, label]` pairs in display order. */
export const KIND_OPTIONS = [...KIND_LABELS];

/**
 * Read the display label of a category kind.
 *
 * @param {string|null} kind - The API kind (`income` or `expense`).
 * @returns {string} "Income" / "Expense", or `''` when unset or unknown.
 */
export function kindLabel(kind) {
  return KIND_LABELS.get(kind) ?? '';
}
