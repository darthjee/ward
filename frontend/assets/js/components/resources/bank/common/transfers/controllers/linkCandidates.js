import { negateAmount } from '../../amounts.js';
import { eligibleDestinations } from './transferDestinations.js';
import { isLinked } from './transferRow.js';

const DECIMAL_PATTERN = /^([-+]?)([0-9]*)(?:[.,]([0-9]*))?$/;

/** Readable label of each reason a ledger row cannot be picked as the counterpart. */
export const LINK_DISABLED_LABELS = new Map([
  ['billPayment', 'bill payment'],
  ['linked', 'already linked'],
  ['amount', "amount doesn't match"],
]);

/**
 * Normalize a decimal string, so equal values compare equal as strings.
 *
 * @description Drops the leading zeros of the integer part, the trailing zeros of the fraction,
 * a `+` sign and the sign of zero (`'-010.50'` → `'-10.5'`, `'-0.00'` → `'0'`). A malformed
 * value is returned trimmed.
 * @param {string} amount - The decimal string.
 * @returns {string} The canonical decimal string.
 */
function canonicalAmount(amount) {
  const text = String(amount ?? '').trim();
  const match = DECIMAL_PATTERN.exec(text);

  if (!match) {
    return text;
  }

  const [, sign, integer, fraction = ''] = match;
  const trimmedFraction = fraction.replace(/0+$/, '');
  const absolute = `${integer.replace(/^0+/, '') || '0'}${trimmedFraction ? `.${trimmedFraction}` : ''}`;

  return absolute === '0' || sign !== '-' ? absolute : `-${absolute}`;
}

/**
 * Whether two signed decimal amounts are exact opposites (`a === -b`).
 *
 * @description Compares decimal strings, never floats.
 * @param {string} first - The first signed decimal string.
 * @param {string} second - The second signed decimal string.
 * @returns {boolean} True when `first` is the negation of `second`.
 */
export function isOppositeAmount(first, second) {
  return canonicalAmount(negateAmount(first)) === canonicalAmount(second);
}

/**
 * Keep the accounts a ledger row may be linked to.
 *
 * @description Shares #185's destination filtering: the active accounts of the same currency,
 * without the current account and the provider expenses.
 * @param {Array<object>} accounts - The owner's accounts.
 * @param {object} currentAccount - The account of the row being linked.
 * @returns {Array<object>} The eligible accounts.
 */
export function filterLinkAccounts(accounts, currentAccount) {
  return eligibleDestinations(accounts, currentAccount);
}

/**
 * Why a ledger row cannot be picked as the counterpart of `sourceRow`.
 *
 * @description Checked in order: a bill payment (bill pairs also carry `transfer`), an already
 * linked row, then an amount that is not the exact opposite of the source's. UX only: the
 * backend stays the enforcement.
 * @param {object} row - The candidate ledger row (on the other account).
 * @param {object} sourceRow - The row being linked.
 * @returns {string|null} `'billPayment'`, `'linked'`, `'amount'`, or `null` when eligible (see
 *   {@link LINK_DISABLED_LABELS}).
 */
export function linkDisabledReason(row, sourceRow) {
  if (row.payment_generated) {
    return 'billPayment';
  }

  if (isLinked(row)) {
    return 'linked';
  }

  return isOppositeAmount(row.amount, sourceRow.amount) ? null : 'amount';
}

/**
 * The readable label of a disabled reason.
 *
 * @param {string|null} reason - The reason (see {@link linkDisabledReason}).
 * @returns {string|null} The label, or `null` when eligible.
 */
export function linkDisabledLabel(reason) {
  return LINK_DISABLED_LABELS.get(reason) ?? null;
}

/**
 * Whether the ledger offers **Link as transfer** on a row.
 *
 * @param {object} row - The ledger row.
 * @returns {boolean} True for an unlinked row that is not a bill payment.
 */
export function canLinkRow(row) {
  return !row.payment_generated && !isLinked(row);
}

/**
 * Whether the ledger offers **Unlink transfer** on a row.
 *
 * @param {object} row - The ledger row.
 * @returns {boolean} True for a linked row that is not a bill payment.
 */
export function canUnlinkRow(row) {
  return !row.payment_generated && isLinked(row);
}
