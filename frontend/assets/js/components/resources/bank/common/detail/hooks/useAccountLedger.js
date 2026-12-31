import {
  useCallback, useEffect, useMemo, useState,
} from 'react';
import BankAccountLoader, { buildBankAccountLoadEffect } from '../controllers/BankAccountLoader.js';
import { guardAccountType } from '../accountTypeGuard.js';

/**
 * Load an account with one page of its (optionally filtered) ledger, reloading on demand.
 *
 * @description An account of another type than the section's is never shown: it redirects to
 * its own section's detail, or shows Not-found for a type without a section (edge case 7).
 * @param {object} context - The owner context.
 * @param {number|string} accountId - The account id.
 * @param {number} page - The ledger page (from the hash query).
 * @param {string} [base] - The section base the page lives under (e.g. `'/bank/debts'`).
 * @param {{q: string, dateFrom: string, dateTo: string}} [filters] - The ledger filters (from
 *   the hash query); the ledger is refetched when one of their values changes.
 * @returns {{data: ({account: object, ledger: object}|null), loadError: (object|null),
 *   notFound: boolean, setNotFound: Function, reload: Function, attempt: number}} The load
 *   state; `reload` re-fetches the account and the current page with the current filters, and `attempt` counts the
 *   reloads.
 */
export default function useAccountLedger(context, accountId, page, base, filters = {}) {
  const { q, dateFrom, dateTo } = filters;
  const [data, setData] = useState(null);
  const [loadError, setLoadError] = useState(null);
  const [notFound, setNotFound] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const loader = useMemo(() => new BankAccountLoader(), []);
  const reload = useCallback(() => setAttempt((value) => value + 1), []);

  useEffect(() => buildBankAccountLoadEffect(loader, context, accountId, page, guardAccountType({
    onLoaded: (loaded) => {
      setData(loaded);
      setLoadError(null);
    },
    onNotFound: () => setNotFound(true),
    onError: setLoadError,
  }, { base, context }), { q, dateFrom, dateTo })(),
  [loader, context, accountId, page, attempt, base, q, dateFrom, dateTo]);

  return {
    data, loadError, notFound, setNotFound, reload, attempt,
  };
}
