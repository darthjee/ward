import CategoriesClient from '../../../../../../client/bank/CategoriesClient.js';
import { buildLoadEffect, runLoad } from '../../../common/runLoad.js';

/**
 * Build the load effect of the categories list. Exported so specs can run it without a React
 * renderer.
 *
 * @description A `404` (non-member organization) reports Not-found; any other failure reports
 * the classified error; a session-expired rejection reports nothing (see `runLoad`).
 * @param {object} context - The owner context.
 * @param {boolean} archived - Whether archived categories are included.
 * @param {{onLoaded: Function, onNotFound: Function, onError: Function}} callbacks - Outcome
 *   callbacks.
 * @param {typeof CategoriesClient} [client] - HTTP client override, for testability.
 * @returns {Function} Effect callback, returning a cleanup that drops late answers.
 */
export function buildCategoryListLoadEffect(context, archived, callbacks, client = CategoriesClient) {
  return buildLoadEffect((isActive) => runLoad(
    () => client.listCategories(context, { archived }), callbacks, isActive,
  ));
}

/**
 * Build the load effect of the edit page. There is no single-category route, so the category is
 * picked from the list that includes the archived ones.
 *
 * @description An id missing from the list (or a malformed one) and a `404` report Not-found;
 * any other failure reports the classified error.
 * @param {object} context - The owner context.
 * @param {string|undefined} categoryId - The id read from the route.
 * @param {{onLoaded: Function, onNotFound: Function, onError: Function}} callbacks - Outcome
 *   callbacks (`onLoaded` receives the category).
 * @param {typeof CategoriesClient} [client] - HTTP client override, for testability.
 * @returns {Function} Effect callback, returning a cleanup that drops late answers.
 */
export function buildCategoryLoadEffect(context, categoryId, callbacks, client = CategoriesClient) {
  const request = async () => {
    const categories = await client.listCategories(context, { archived: true });

    return categories.find((category) => String(category.id) === categoryId);
  };
  const onLoaded = (category) => (category ? callbacks.onLoaded(category) : callbacks.onNotFound());

  return buildLoadEffect((isActive) => runLoad(request, { ...callbacks, onLoaded }, isActive));
}
