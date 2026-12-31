import { useCallback, useEffect, useState } from 'react';
import CategoriesClient from '../../../../../../client/bank/CategoriesClient.js';
import { buildLoadEffect, runLoad } from '../../runLoad.js';

const ignore = () => undefined;

/**
 * Build the load effect of the ledger's categories. Exported so specs can run it without a
 * React renderer.
 *
 * @description Archived categories are included: one request feeds both the picker and the
 * ledger names. Failures are silent, so they never block the ledger or raise the page alert.
 * @param {object} context - The owner context.
 * @param {Function} onLoaded - Receives the categories on success.
 * @param {typeof CategoriesClient} [client] - HTTP client override, for testability.
 * @returns {Function} Effect callback, returning a cleanup that drops late answers.
 */
export function buildLedgerCategoriesLoadEffect(context, onLoaded, client = CategoriesClient) {
  return buildLoadEffect((isActive) => runLoad(
    () => client.listCategories(context, { archived: true }),
    {
      onLoaded: (categories) => {
        if (categories) {
          onLoaded(categories);
        }
      },
      onNotFound: ignore,
      onError: ignore,
    },
    isActive,
  ));
}

/**
 * Load the context's categories for an account detail page, refetching with every account and
 * ledger load.
 *
 * @param {object} context - The owner context.
 * @param {number} page - The ledger page.
 * @param {number} ledgerAttempt - The account + ledger reload counter.
 * @param {{q: string, dateFrom: string, dateTo: string}} [filters] - The ledger filters.
 * @returns {{categories: (Array<object>|null), reload: Function}} The categories (`null` until
 *   the first success; a failed refetch keeps the last list) and their own refetch.
 */
export default function useLedgerCategories(context, page, ledgerAttempt, filters = {}) {
  const { q, dateFrom, dateTo } = filters;
  const [categories, setCategories] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const reload = useCallback(() => setAttempt((value) => value + 1), []);

  useEffect(
    () => buildLedgerCategoriesLoadEffect(context, setCategories)(),
    [context, page, ledgerAttempt, attempt, q, dateFrom, dateTo],
  );

  return { categories, reload };
}
