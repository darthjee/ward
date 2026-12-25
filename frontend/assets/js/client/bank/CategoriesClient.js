import ApiClient from '../api/ApiClient.js';
import { whitelist } from './accountBodies.js';
import { contextPath } from '../../utils/context/ownerContext.js';

/** The only keys a category create / update may send (owner fields are never sent). */
export const CATEGORY_FIELDS = ['name', 'kind'];

/**
 * Build the context-aware path of a category.
 *
 * @param {object} context - The owner context.
 * @param {number|string} id - The category id.
 * @param {string} [suffix] - A path suffix, e.g. `/archive`.
 * @returns {string} The API path, with the `.json` suffix.
 */
function categoryPath(context, id, suffix = '') {
  return contextPath(context, `/bank/categories/${id}${suffix}.json`);
}

/**
 * HTTP client for the transaction categories, in both owner contexts.
 *
 * @description Every method takes the owner context first and builds its path through
 * `contextPath` (`/bank/...` for Personal, `/orgs/:orgId/bank/...` for an organization). Bodies
 * are whitelisted to {@link CATEGORY_FIELDS}. Every method may resolve `undefined` when the
 * session turned out to be expired (see {@link ApiClient}).
 */
const CategoriesClient = {
  /**
   * Fetch the categories, ordered by name.
   *
   * @param {object} context - The owner context.
   * @param {object} [options] - List options.
   * @param {boolean} [options.archived] - Whether archived categories are included.
   * @returns {Promise<Array<object>|undefined>} The categories.
   */
  async listCategories(context, { archived = false } = {}) {
    return ApiClient.getJson(contextPath(context, `/bank/categories.json?archived=${Boolean(archived)}`));
  },

  /**
   * Create a category.
   *
   * @param {object} context - The owner context.
   * @param {{name: string, kind: string}} attrs - The category fields.
   * @returns {Promise<object|undefined>} The created category.
   */
  async createCategory(context, attrs) {
    return ApiClient.postJson(contextPath(context, '/bank/categories.json'), whitelist(attrs, CATEGORY_FIELDS));
  },

  /**
   * Update a category.
   *
   * @param {object} context - The owner context.
   * @param {number|string} id - The category id.
   * @param {object} attrs - The fields to change.
   * @returns {Promise<object|undefined>} The updated category.
   */
  async updateCategory(context, id, attrs) {
    return ApiClient.patchJson(categoryPath(context, id), whitelist(attrs, CATEGORY_FIELDS));
  },

  /**
   * Archive a category.
   *
   * @param {object} context - The owner context.
   * @param {number|string} id - The category id.
   * @returns {Promise<object|undefined>} The archived category.
   */
  async archiveCategory(context, id) {
    return ApiClient.postJson(categoryPath(context, id, '/archive'), {});
  },

  /**
   * Unarchive a category.
   *
   * @param {object} context - The owner context.
   * @param {number|string} id - The category id.
   * @returns {Promise<object|undefined>} The unarchived category.
   */
  async unarchiveCategory(context, id) {
    return ApiClient.postJson(categoryPath(context, id, '/unarchive'), {});
  },

  /**
   * Delete a category that no transaction uses.
   *
   * @param {object} context - The owner context.
   * @param {number|string} id - The category id.
   * @returns {Promise<object|undefined>} The (empty) response body.
   */
  async deleteCategory(context, id) {
    return ApiClient.deleteJson(categoryPath(context, id));
  },
};

export default CategoriesClient;
