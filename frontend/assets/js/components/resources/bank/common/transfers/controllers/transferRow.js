import { ledgerPageHref } from '../../detail/ledgerPageHref.js';
import { isCleared } from '../../reconciliation/controllers/eligibility.js';
import { SECTION_BY_TYPE } from '../../sections.js';

/**
 * The transfer of a ledger row.
 *
 * @description A missing `transfer` (a cached pre-deploy response) is treated as `null`.
 * @param {object|null|undefined} row - The ledger row.
 * @returns {{id: number, counterpart: object}|null} The transfer, or `null`.
 */
export function transferOf(row) {
  return row?.transfer ?? null;
}

/**
 * The schedule that generated a row's transfer.
 *
 * @description A missing `schedule_id` (a cached response) is treated as `null`.
 * @param {object|null|undefined} row - The ledger row.
 * @returns {number|null} The schedule id, or `null`.
 */
export function scheduleIdOf(row) {
  return transferOf(row)?.schedule_id ?? null;
}

/**
 * Whether a ledger row is one side of a transfer.
 *
 * @param {object|null|undefined} row - The ledger row.
 * @returns {boolean} True when the row is linked.
 */
export function isLinked(row) {
  return transferOf(row) !== null;
}

/**
 * Whether a ledger row is one side of a linked bill payment.
 *
 * @description A bill payment's pair (the payment and the withdrawal) cannot be deleted from
 * the ledger; the payment has to be undone from the bill.
 * @param {object|null|undefined} row - The ledger row.
 * @returns {boolean} True when the row is payment-generated and linked.
 */
export function isBillPaymentPair(row) {
  return Boolean(row?.payment_generated) && isLinked(row);
}

/**
 * The other side of a linked row.
 *
 * @param {object|null|undefined} row - The ledger row.
 * @returns {{transaction_id: number, account_id: number, account_name: string,
 *   account_type: string, account_archived: boolean, cleared: boolean}|null} The counterpart,
 *   or `null`.
 */
export function counterpartOf(row) {
  return transferOf(row)?.counterpart ?? null;
}

/**
 * Whether the other side of a linked row blocks the changes touching both sides.
 *
 * @param {object|null|undefined} row - The ledger row.
 * @returns {boolean} True when the counterpart is cleared or its account is archived.
 */
export function isCounterpartLocked(row) {
  const counterpart = counterpartOf(row);

  return Boolean(counterpart?.cleared || counterpart?.account_archived);
}

/**
 * Whether the changes touching both sides of a row (its amount, deleting it) are locked.
 *
 * @param {object} row - The ledger row.
 * @returns {boolean} True when the row is cleared, or its counterpart is cleared or archived.
 */
export function isPairLocked(row) {
  return isCleared(row) || isCounterpartLocked(row);
}

/**
 * The hash of the counterpart account's detail page (first ledger page).
 *
 * @param {object} row - The linked ledger row.
 * @param {object} context - The owner context.
 * @returns {string|undefined} The hash, or `undefined` for an unlinked row or an unknown or
 *   missing account type.
 */
export function counterpartHref(row, context) {
  const counterpart = counterpartOf(row);
  const base = SECTION_BY_TYPE.get(counterpart?.account_type);

  return base ? ledgerPageHref(context, base, counterpart.account_id, 1) : undefined;
}

/**
 * Why the other side locks a row.
 *
 * @param {object} row - The ledger row.
 * @returns {string|null} The hint (cleared takes precedence over archived), or `null` when the
 *   counterpart locks nothing.
 */
export function counterpartLockHint(row) {
  if (!isCounterpartLocked(row)) {
    return null;
  }

  const { account_name: name, cleared } = counterpartOf(row);

  return `Locked — the other side, in ${name}, is ${cleared ? 'cleared' : 'archived'}.`;
}

/**
 * The hint of a linked row's editable amount.
 *
 * @param {object} row - The linked ledger row.
 * @returns {string} The hint.
 */
export function counterpartAmountHint(row) {
  return `Also updates ${counterpartOf(row).account_name}.`;
}
