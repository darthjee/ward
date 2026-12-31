/** Account types that offer no transfer out of them. */
const NO_TRANSFER_TYPES = new Set(['provider_expense', 'credit_card']);

/**
 * Whether the detail page of an account offers a transfer out of it.
 *
 * @description UX only: the backend stays the enforcement.
 * @param {object} account - The loaded account.
 * @param {{canWrite: boolean}} state - The page state, with the caller's write permission.
 * @returns {boolean} True for a writer on an active account other than a provider expense or a
 *   credit card (the backend accepts no transfer out of either).
 */
export function canTransfer(account, { canWrite }) {
  return Boolean(canWrite) && !account.archived_at && !NO_TRANSFER_TYPES.has(account.type);
}
