import { useCallback, useMemo, useRef, useState } from 'react';
import BankClient from '../../../../../../client/bank/BankClient.js';
import { classifyError } from '../../bankErrors.js';
import { runLoad } from '../../runLoad.js';
import { DESTINATION_GROUPS, eligibleDestinations, groupDestinations } from '../controllers/transferDestinations.js';

const INITIAL_STATE = { groups: null, loading: false, error: null };

/**
 * Whether the destinations were loaded and none is eligible.
 *
 * @param {{groups: (Array<object>|null)}} state - The destinations state.
 * @returns {boolean} `false` while not loaded.
 */
export function isEmpty({ groups }) {
  return Array.isArray(groups) && groups.length === 0;
}

/**
 * Build the load of the transfer destinations. Exported so specs can run it without a React
 * renderer.
 *
 * @description The load is triggered by an event (not an effect), so there is no cleanup:
 * each call takes a ticket from `requests`, and only the latest one may write state.
 * @param {object} options - The load options.
 * @param {object} options.context - The owner context.
 * @param {object} options.source - The source account.
 * @param {Function} options.setState - The destinations state setter.
 * @param {{current: number}} options.requests - The request sequence counter.
 * @param {typeof BankClient} [options.client] - HTTP client override, for testability.
 * @returns {Function} `load()`, resolving once its outcome is reported or dropped.
 */
export function buildTransferDestinationsLoad({
  context, source, setState, requests, client = BankClient,
}) {
  function load() {
    const ticket = ++requests.current;
    const fail = (error) => setState({ groups: null, loading: false, error: { ...error, retry: load } });

    setState((prev) => ({ ...prev, loading: true, error: null }));

    return runLoad(
      () => Promise.all([...DESTINATION_GROUPS.keys()]
        .map((type) => client.listAccounts(context, { type, archived: false }))),
      {
        onLoaded: (lists) => setState({
          groups: groupDestinations(eligibleDestinations(lists.flat(), source)),
          loading: false,
          error: null,
        }),
        onNotFound: () => fail(classifyError(undefined)),
        onError: fail,
      },
      () => ticket === requests.current,
    );
  }

  return load;
}

/**
 * The destinations of a transfer out of an account, loaded only on demand.
 *
 * @param {object} context - The owner context (kept stable by the page).
 * @param {object} source - The source account.
 * @returns {{state: {groups: (Array<object>|null), loading: boolean, error: (object|null)},
 *   load: Function, dismiss: Function}} The state, the (re)load and the error dismissal.
 */
export default function useTransferDestinations(context, source) {
  const [state, setState] = useState(INITIAL_STATE);
  const requests = useRef(0);
  const load = useMemo(
    () => buildTransferDestinationsLoad({
      context, source, setState, requests,
    }),
    [context, source],
  );
  const dismiss = useCallback(() => setState((prev) => ({ ...prev, error: null })), []);

  return { state, load, dismiss };
}
