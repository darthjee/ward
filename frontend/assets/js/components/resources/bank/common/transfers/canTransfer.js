/**
 * Whether the detail page of an account offers a transfer out of it.
 *
 * @description UX only: the backend stays the enforcement.
 * @param {object} account - The loaded account.
 * @param {{canWrite: boolean}} state - The page state, with the caller's write permission.
 * @returns {boolean} True for a writer on an active account other than a provider expense.
 */
export function canTransfer(account, { canWrite }) {
  return Boolean(canWrite) && !account.archived_at && account.type !== 'provider_expense';
}
