/** The destination groups, in display order: account type to `<optgroup>` label. */
export const DESTINATION_GROUPS = new Map([
  ['regular', 'Accounts'],
  ['debt', 'Debts'],
  ['investment', 'Investments'],
]);

/**
 * Keep the accounts a transfer out of `source` may go to.
 *
 * @param {Array<object>} accounts - The owner's accounts.
 * @param {object} source - The source account.
 * @returns {Array<object>} The active accounts of the same currency, without the source and the
 *   provider expenses.
 */
export function eligibleDestinations(accounts, source) {
  return accounts.filter((account) => account.currency === source.currency
    && !account.archived_at
    && account.id !== source.id
    && account.type !== 'provider_expense');
}

/**
 * Group the destinations by account type, each group sorted by name.
 *
 * @param {Array<object>} accounts - The eligible accounts.
 * @returns {Array<{type: string, label: string, accounts: Array<object>}>} The non-empty groups,
 *   in {@link DESTINATION_GROUPS} order.
 */
export function groupDestinations(accounts) {
  return [...DESTINATION_GROUPS]
    .map(([type, label]) => ({
      type,
      label,
      accounts: accounts
        .filter((account) => account.type === type)
        .sort((first, second) => first.name.localeCompare(second.name)),
    }))
    .filter((group) => group.accounts.length > 0);
}

/**
 * Find a destination in the groups.
 *
 * @param {Array<object>|null} groups - The destination groups (`null` while not loaded).
 * @param {number|string} id - The account id, as a number or as the select's value.
 * @returns {object|undefined} The account.
 */
export function findDestination(groups, id) {
  return (groups ?? [])
    .flatMap((group) => group.accounts)
    .find((account) => String(account.id) === String(id));
}
