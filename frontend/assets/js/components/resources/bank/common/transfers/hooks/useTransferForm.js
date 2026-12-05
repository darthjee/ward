import { useCallback, useState } from 'react';
import TransferFormController, { initialTransferForm } from '../controllers/TransferFormController.js';
import useTransferDestinations, { isEmpty } from './useTransferDestinations.js';

/**
 * Pick the error the form's single alert shows: the submit error first (the latest action),
 * otherwise the destination load error.
 *
 * @param {{error: (object|null)}} state - The form state.
 * @param {{error: (object|null)}} destinations - The destinations state.
 * @returns {object|null} The classified error, or `null`.
 */
export function alertError(state, destinations) {
  return state.error ?? destinations.error ?? null;
}

/**
 * Whether the transfer may not be submitted: pending, or without destinations to choose from
 * (loading, not loaded, or none eligible).
 *
 * @param {{pending: boolean}} state - The form state.
 * @param {{groups: (Array<object>|null), loading: boolean}} destinations - The destinations state.
 * @returns {boolean} True when Submit is disabled.
 */
export function submitDisabled(state, destinations) {
  return state.pending || destinations.loading || destinations.groups === null
    || isEmpty(destinations);
}

/**
 * Build the handlers of the transfer form. Exported so specs can run them without a React
 * renderer.
 *
 * @param {object} deps - The handler dependencies.
 * @param {object} deps.state - The form state.
 * @param {Function} deps.update - Merges a patch into the form state.
 * @param {{submit: Function}} deps.controller - The transfer form controller.
 * @param {{state: object, load: Function, dismiss: Function}} deps.destinations - The
 *   destinations (see `useTransferDestinations`).
 * @returns {{onTransferToggle: Function, onTransferCancel: Function,
 *   onTransferChange: Function, onTransferSubmit: Function, onTransferRetry: Function,
 *   onTransferDismiss: Function}} The handlers.
 */
export function buildTransferHandlers({
  state, update, controller, destinations,
}) {
  const reset = () => update(initialTransferForm());

  return {
    onTransferToggle: () => {
      if (state.open) {
        reset();
        return;
      }

      update({ open: true });
      destinations.load();
    },
    onTransferCancel: reset,
    onTransferChange: (event) => {
      const { name, value } = event.target;
      const errors = Object.entries(state.errors).filter(([field]) => field !== name);

      update({ values: { ...state.values, [name]: value }, errors: Object.fromEntries(errors) });
    },
    onTransferSubmit: (event) => {
      event.preventDefault();
      return state.pending ? undefined : controller.submit(state.values);
    },
    onTransferRetry: () => alertError(state, destinations.state)?.retry(),
    onTransferDismiss: () => {
      update({ error: null });
      destinations.dismiss();
    },
  };
}

/**
 * State and handlers of an account's **Transfer** form, independent of the ledger form.
 *
 * @description The destinations are loaded when the form is opened (and reloaded on each
 * re-open). Submitting goes through {@link TransferFormController}.
 * @param {{context: object, account: object, reload: Function}} deps - The owner context, the
 *   source account and the account + ledger reload.
 * @returns {{state: object, destinations: object, handlers: object}} The form state, the
 *   destinations state and the handlers (see {@link buildTransferHandlers}).
 */
export default function useTransferForm({ context, account, reload }) {
  const [state, setState] = useState(() => initialTransferForm());
  const update = useCallback((patch) => setState((current) => ({ ...current, ...patch })), []);
  const destinations = useTransferDestinations(context, account);
  const controller = new TransferFormController({
    context, account, update, reload, reloadDestinations: destinations.load,
  });

  return {
    state,
    destinations: destinations.state,
    handlers: buildTransferHandlers({
      state, update, controller, destinations,
    }),
  };
}
