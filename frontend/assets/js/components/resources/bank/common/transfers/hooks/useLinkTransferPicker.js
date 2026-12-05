import {
  useCallback, useEffect, useMemo, useRef, useState,
} from 'react';
import TransferLinkController, { initialLinkPicker } from '../controllers/TransferLinkController.js';
import useTransferDestinations from './useTransferDestinations.js';
import { buildLoadEffect } from '../../runLoad.js';
import { currentHash } from '../../currentHash.js';

/**
 * Pick the error the picker's alert shows: the picker's own error first (the latest action),
 * otherwise the account list's load error.
 *
 * @param {{error: (object|null)}} state - The picker state.
 * @param {{error: (object|null)}} accounts - The account list state.
 * @returns {object|null} The classified error, or `null`.
 */
export function pickerError(state, accounts) {
  return state.error ?? accounts.error ?? null;
}

/**
 * Merge a patch into the picker state.
 *
 * @param {object} current - The picker state.
 * @param {object|Function} patch - The patch, or a function of the state returning it.
 * @returns {object} The next state.
 */
export function mergePatch(current, patch) {
  return { ...current, ...(typeof patch === 'function' ? patch(current) : patch) };
}

/**
 * Build the effect loading the chosen account's ledger page. Exported so specs can run it
 * without a React renderer.
 *
 * @param {TransferLinkController} controller - The picker controller.
 * @param {{target: (object|null), page: number}} state - The picker state.
 * @returns {Function} The effect callback: nothing without a chosen account, otherwise starts
 *   the load and returns the cleanup dropping its late answer.
 */
export function buildLedgerEffect(controller, { target, page }) {
  return () => (target
    ? buildLoadEffect((isActive) => controller.loadLedger(target, page, isActive))()
    : undefined);
}

/**
 * Build the handlers of the link picker. Exported so specs can run them without a React
 * renderer.
 *
 * @param {object} deps - The handler dependencies.
 * @param {object} deps.state - The picker state.
 * @param {Function} deps.update - Merges a patch into the picker state.
 * @param {TransferLinkController} deps.controller - The picker controller.
 * @param {{state: object, dismiss: Function}} deps.accounts - The account list (see
 *   `useTransferDestinations`).
 * @param {Function} deps.onClose - Closes the picker.
 * @returns {{onChooseAccount: Function, onBack: Function, onNavigate: Function, onPick: Function,
 *   onRetry: Function, onDismiss: Function, onClose: Function}} The handlers.
 */
export function buildLinkPickerHandlers({
  state, update, controller, accounts, onClose,
}) {
  return {
    onChooseAccount: (target) => controller.chooseAccount(target),
    onBack: () => controller.back(),
    onNavigate: (page, event) => {
      event?.preventDefault();
      controller.goToPage(page);
    },
    onPick: (candidate) => (state.pending ? undefined : controller.link(candidate)),
    onRetry: () => pickerError(state, accounts.state)?.retry?.(),
    onDismiss: () => {
      update({ error: null });
      accounts.dismiss();
    },
    onClose: () => (state.pending ? undefined : onClose()),
  };
}

/**
 * State and handlers of the **Link as transfer** picker of a ledger row.
 *
 * @description Mounted when the picker opens (so each opening starts fresh): loads the eligible
 * accounts (shared with the Transfer form, see `useTransferDestinations`), then the chosen
 * account's ledger page whenever the account, the page or the reload counter changes.
 * @param {{context: object, account: object, row: object, onClose: Function,
 *   onLinked: Function}} deps - The owner context, the row's account, the row being linked,
 *   the close callback and the callback run once linked (closes and reloads the page).
 * @returns {{state: object, handlers: object}} The helper state (the picker state plus
 *   `accounts`, `account`, `row` and `selfHref`) and the handlers (see
 *   {@link buildLinkPickerHandlers}).
 */
export default function useLinkTransferPicker({
  context, account, row, onClose, onLinked,
}) {
  const [state, setState] = useState(initialLinkPicker);
  const update = useCallback((patch) => setState((current) => mergePatch(current, patch)), []);
  const accounts = useTransferDestinations(context, account);
  // The page hands a new callback on every render; a ref keeps the controller stable.
  const onLinkedRef = useRef(onLinked);
  const controller = useMemo(() => new TransferLinkController({
    context, account, row, update, onLinked: () => onLinkedRef.current?.(),
  }), [context, account, row, update]);
  const { load } = accounts;

  useEffect(() => {
    onLinkedRef.current = onLinked;
  });

  useEffect(() => {
    load();
  }, [load]);

  const { target, page, ledgerVersion } = state;

  useEffect(
    () => buildLedgerEffect(controller, { target, page })(),
    [controller, target, page, ledgerVersion],
  );

  return {
    state: {
      ...state, accounts: accounts.state, account, row, selfHref: currentHash(),
    },
    handlers: buildLinkPickerHandlers({
      state, update, controller, accounts, onClose,
    }),
  };
}
