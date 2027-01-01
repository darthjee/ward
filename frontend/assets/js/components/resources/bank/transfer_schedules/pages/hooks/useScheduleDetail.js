import { useEffect, useMemo, useState } from 'react';
import useOwnerContext from '../../../../../common/ownerContext/hooks/useOwnerContext.js';
import useCan from '../../../../../common/ownerContext/hooks/useCan.js';
import TransferSchedulesClient from '../../../../../../client/bank/TransferSchedulesClient.js';
import { ACTIONS } from '../../../../../../utils/permissions/orgPermissions.js';
import Router from '../../../../../../utils/routing/Router.js';
import { buildLoadEffect, runLoad } from '../../../common/runLoad.js';
import { pageFromHash } from '../../../common/pageQuery.js';
import { currentHash } from '../../../common/currentHash.js';
import { TRANSFER_SCHEDULES_BASE } from '../../../common/sections.js';
import ScheduleActionsController from '../controllers/ScheduleActionsController.js';

/**
 * Read the schedule id of the detail page's route. Exported for specs.
 *
 * @param {string} [hash] - The window location hash.
 * @returns {string|undefined} The id.
 */
export function readDetailId(hash = currentHash()) {
  return Router.extractContextParams(`${TRANSFER_SCHEDULES_BASE}/:scheduleId`, hash).scheduleId;
}

/**
 * Load the schedule and one page of its history.
 *
 * @param {object} context - The owner context.
 * @param {string} id - The schedule id.
 * @param {number} page - The history page.
 * @param {typeof TransferSchedulesClient} client - HTTP client.
 * @returns {Promise<{schedule: object, history: object}|undefined>} The data (`undefined` when
 *   the session expired).
 */
async function fetchDetail(context, id, page, client) {
  const [response, history] = await Promise.all([
    client.getSchedule(context, id),
    client.listOccurrences(context, id, page),
  ]);

  return response && history ? { schedule: response.transfer_schedule, history } : undefined;
}

/**
 * Build the load effect of the detail page. Exported so specs can run it without a React
 * renderer.
 *
 * @param {{context: object, id: string, page: number}} request - What to load.
 * @param {{onLoaded: Function, onNotFound: Function, onError: Function,
 *   onSettled: Function}} callbacks - Outcome callbacks (`onSettled` follows any outcome).
 * @param {typeof TransferSchedulesClient} [client] - HTTP client override.
 * @returns {Function} Effect callback, returning a cleanup that drops late answers.
 */
export function buildScheduleDetailLoadEffect({ context, id, page }, callbacks, client = TransferSchedulesClient) {
  return buildLoadEffect(async (isActive) => {
    await runLoad(() => fetchDetail(context, id, page, client), callbacks, isActive);

    if (isActive()) {
      callbacks.onSettled();
    }
  });
}

/**
 * Build the page handlers. Exported so specs can run them without a React renderer.
 *
 * @param {object} deps - Handler dependencies.
 * @param {ScheduleActionsController} deps.controller - The controller.
 * @param {object|null} deps.data - The loaded schedule and history.
 * @param {string|null} deps.confirm - The action awaiting confirmation.
 * @param {Function} deps.setConfirm - Opens / closes the confirmation.
 * @param {object|null} deps.actionError - The action's error (may carry `retry`).
 * @param {Function} deps.setActionError - Sets the action's error.
 * @param {Function} deps.setError - Sets the load error.
 * @param {Function} deps.reload - Reloads the data.
 * @returns {object} The handlers.
 */
export function buildScheduleDetailHandlers({
  controller, data, confirm, setConfirm, actionError, setActionError, setError, reload,
}) {
  const confirmed = new Map([['stop', () => controller.stop()], ['delete', () => controller.remove()]]);

  return {
    onPause: () => controller.pause(),
    onResume: () => controller.resume(),
    onSkip: () => controller.skip(data?.schedule.next_occurrence.nominal_date),
    onUnskip: (nominalDate) => controller.unskip(nominalDate),
    onStop: () => setConfirm('stop'),
    onDelete: () => setConfirm('delete'),
    onConfirm: () => confirmed.get(confirm)?.(),
    onCancelConfirm: () => setConfirm(null),
    onRetryAction: () => actionError?.retry?.(),
    onDismissAction: () => setActionError(null),
    onRetry: () => {
      setError(null);
      reload();
    },
    onDismiss: () => setError(null),
  };
}

/**
 * State and handlers of the schedule detail page, its history page read from the hash query.
 *
 * @description The owner context and schedule id are captured on mount.
 * @returns {{context: object, notFound: boolean, state: object, handlers: object}} The owner
 *   context, whether to show Not-found, the helper state and its handlers.
 */
export default function useScheduleDetail() {
  const { context: routeContext } = useOwnerContext();
  const [context] = useState(routeContext);
  const [id] = useState(() => readDetailId());
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [actionError, setActionError] = useState(null);
  const [notFound, setNotFound] = useState(false);
  const [pending, setPending] = useState(false);
  const [confirm, setConfirm] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const page = pageFromHash(currentHash());
  const canWrite = useCan(ACTIONS.WRITE);
  const canDelete = useCan(ACTIONS.DELETE);
  const reload = () => setAttempt((value) => value + 1);
  const controller = useMemo(() => new ScheduleActionsController({
    context,
    scheduleId: id,
    setPending,
    setActionError,
    setConfirm,
    reload: () => setAttempt((value) => value + 1),
  }), [context, id]);

  useEffect(() => buildScheduleDetailLoadEffect({ context, id, page }, {
    onLoaded: (loaded) => {
      if (!loaded) return;

      setData(loaded);
      setError(null);
    },
    onNotFound: () => setNotFound(true),
    onError: setError,
    onSettled: () => setPending(false),
  })(), [context, id, page, attempt]);

  return {
    context,
    notFound,
    state: {
      context, page, data, error, actionError, pending, confirm, canWrite, canDelete,
    },
    handlers: buildScheduleDetailHandlers({
      controller, data, confirm, setConfirm, actionError, setActionError, setError, reload,
    }),
  };
}
