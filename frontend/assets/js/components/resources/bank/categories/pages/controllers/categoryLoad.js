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
