import { KIND_LABELS } from '../../common/categoryLabels.js';

/** Largest category name accepted, in code points (mirrors the backend). */
export const NAME_MAX_LENGTH = 255;

/**
 * Build the empty create form: no kind is preselected.
 *
 * @returns {{name: string, kind: string}} The form fields.
 */
export function emptyCategoryFields() {
  return { name: '', kind: '' };
}

/**
 * Build the edit form from a loaded category.
 *
 * @param {object} category - The category response.
 * @returns {{name: string, kind: string}} The form fields.
 */
export function fieldsFromCategory(category) {
  return { name: category.name ?? '', kind: category.kind ?? '' };
}

/**
 * Validate the trimmed name.
 *
 * @param {string} name - The trimmed name.
 * @returns {string|null} The error, or `null`.
 */
function nameError(name) {
  if (!name) {
    return 'Name is required';
  }

  return [...name].length > NAME_MAX_LENGTH ? `Name must be at most ${NAME_MAX_LENGTH} characters` : null;
}

/**
 * Validate the form and build the request body.
 *
 * @param {{name: string, kind: string}} fields - The form fields.
 * @returns {{errors: object, body: (object|null)}} The field errors and, when valid, the body.
 */
export function validateCategoryFields(fields) {
  const name = String(fields.name ?? '').trim();
  const errors = Object.fromEntries([
    ['name', nameError(name)],
    ['kind', KIND_LABELS.has(fields.kind) ? null : 'Choose a kind'],
  ].filter(([, error]) => error));

  return { errors, body: Object.keys(errors).length ? null : { name, kind: fields.kind } };
}

/**
 * Keep only the body entries that differ from the loaded category.
 *
 * @param {object} body - The validated body.
 * @param {object} category - The loaded category.
 * @returns {object} The changed entries.
 */
export function changedCategoryFields(body, category) {
  const before = new Map(Object.entries(fieldsFromCategory(category)));

  return Object.fromEntries(Object.entries(body).filter(([key, value]) => before.get(key) !== value));
}
