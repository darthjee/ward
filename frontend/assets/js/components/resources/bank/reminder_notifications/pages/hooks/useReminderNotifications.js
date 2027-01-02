import { useEffect, useState } from 'react';
import BankClient from '../../../../../../client/bank/BankClient.js';
import { PERSONAL } from '../../../../../../utils/context/ownerContext.js';
import ReminderNotificationsController from '../controllers/ReminderNotificationsController.js';
import { buildLoadEffect, runLoad } from '../../../common/runLoad.js';
import { pageFromHash } from '../../../common/pageQuery.js';
import { currentHash } from '../../../common/currentHash.js';

/**
 * Build the load effect of the reminder inbox, always in the Personal context. Exported so specs
 * can run it without a React renderer.
 *
 * @param {number} page - The 1-based page.
 * @param {{onLoaded: Function, onNotFound: Function, onError: Function}} callbacks - Outcome
 *   callbacks (see `runLoad`).
 * @param {typeof BankClient} [client] - HTTP client override.
 * @returns {Function} Effect callback, returning a cleanup that drops late answers.
 */
export function buildRemindersLoadEffect(page, callbacks, client = BankClient) {
  return buildLoadEffect(
    (isActive) => runLoad(() => client.listReminderNotifications(PERSONAL, page), callbacks, isActive),
  );
}

/**
 * State of the reminder inbox page, with the page read from the hash query.
 *
 * @returns {{page: number, data: (object|null), error: (object|null), notFound: boolean,
 *   markError: (object|null), pendingIds: Set<number>,
 *   handlers: {onRetry: Function, onDismiss: Function, onDismissMark: Function,
 *   onMarkRead: Function}}} The inbox state and its handlers.
 */
export default function useReminderNotifications() {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [notFound, setNotFound] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [markError, setMarkError] = useState(null);
  const [pendingIds, setPendingIds] = useState(() => new Set());
  const page = pageFromHash(currentHash());
  const reload = () => setAttempt((value) => value + 1);
  const [controller] = useState(() => new ReminderNotificationsController({
    setPendingIds, setMarkError, reload,
  }));

  useEffect(() => buildRemindersLoadEffect(page, {
    onLoaded: (loaded) => {
      setData(loaded);
      setError(null);
    },
    onNotFound: () => setNotFound(true),
    onError: setError,
  })(), [page, attempt]);

  useEffect(() => controller.clearError(), [controller, page]);

  const handlers = {
    onRetry: () => {
      setError(null);
      reload();
    },
    onDismiss: () => setError(null),
    onDismissMark: () => controller.clearError(),
    onMarkRead: (id) => controller.markRead(id),
  };

  return {
    page, data, error, notFound, markError, pendingIds, handlers,
  };
}
