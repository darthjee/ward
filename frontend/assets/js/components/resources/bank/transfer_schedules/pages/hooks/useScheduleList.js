import { useEffect, useState } from 'react';
import useOwnerContext from '../../../../../common/ownerContext/hooks/useOwnerContext.js';
import useCan from '../../../../../common/ownerContext/hooks/useCan.js';
import TransferSchedulesClient from '../../../../../../client/bank/TransferSchedulesClient.js';
import { ACTIONS } from '../../../../../../utils/permissions/orgPermissions.js';
import { buildLoadEffect, runLoad } from '../../../common/runLoad.js';
import { pageFromHash } from '../../../common/pageQuery.js';
import { currentHash } from '../../../common/currentHash.js';

/**
 * Build the load effect of the schedules list. Exported so specs can run it without a React
 * renderer.
 *
 * @param {object} context - The owner context.
 * @param {number} page - The 1-based page.
 * @param {{onLoaded: Function, onNotFound: Function, onError: Function}} callbacks - Outcome
 *   callbacks (see `runLoad`).
 * @param {typeof TransferSchedulesClient} [client] - HTTP client override.
 * @returns {Function} Effect callback, returning a cleanup that drops late answers.
 */
export function buildScheduleListLoadEffect(context, page, callbacks, client = TransferSchedulesClient) {
  return buildLoadEffect((isActive) => runLoad(() => client.listSchedules(context, page), callbacks, isActive));
}

/**
 * State of the scheduled transfers list page, with the page read from the hash query.
 *
 * @description The page is remounted on a context change (see AppHelper), so the first context
 * is kept.
 * @returns {{context: object, page: number, data: (object|null), error: (object|null),
 *   notFound: boolean, canWrite: boolean,
 *   handlers: {onRetry: Function, onDismiss: Function}}} The list state and its alert handlers.
 */
export default function useScheduleList() {
  const { context: routeContext } = useOwnerContext();
  const [context] = useState(routeContext);
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [notFound, setNotFound] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const page = pageFromHash(currentHash());
  const canWrite = useCan(ACTIONS.WRITE);

  useEffect(() => buildScheduleListLoadEffect(context, page, {
    onLoaded: (loaded) => {
      setData(loaded);
      setError(null);
    },
    onNotFound: () => setNotFound(true),
    onError: setError,
  })(), [context, page, attempt]);

  const handlers = {
    onRetry: () => {
      setError(null);
      setAttempt((value) => value + 1);
    },
    onDismiss: () => setError(null),
  };

  return {
    context, page, data, error, notFound, canWrite, handlers,
  };
}
