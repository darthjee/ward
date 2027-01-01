import { DESTINATION_GROUPS, groupDestinations } from '../../../common/transfers/controllers/transferDestinations.js';
import { accountLabel } from '../../common/scheduleLabels.js';

const PLACEHOLDER = 'Choose an account';

/**
 * Find a loaded account by its select value or id.
 *
 * @param {Array<object>} accounts - The loaded accounts.
 * @param {number|string} id - The id.
 * @returns {object|undefined} The account.
 */
export function findAccount(accounts, id) {
  return accounts.find((account) => String(account.id) === String(id));
}

/**
 * Whether an account may be chosen as a source.
 *
 * @param {object} account - The account.
 * @returns {boolean} `true` for an active `regular`, `debt` or `investment` account.
 */
export function isEligibleSource(account) {
  return !account.archived_at && DESTINATION_GROUPS.has(account.type);
}

/**
 * Whether an account may be chosen as the destination of a source.
 *
 * @param {object} account - The account.
 * @param {number|string} sourceId - The chosen source id (`''` when none).
 * @param {string|null} currency - The source currency (`null` when unknown).
 * @returns {boolean} `true` when eligible.
 */
export function isEligibleDestination(account, sourceId, currency) {
  return isEligibleSource(account)
    && String(account.id) !== String(sourceId)
    && (!currency || account.currency === currency);
}

/**
 * The currency of the chosen source, falling back to the schedule's saved one when the source is
 * unavailable.
 *
 * @param {Array<object>} accounts - The loaded accounts.
 * @param {number|string} sourceId - The chosen source id.
 * @param {object|null} schedule - The edited schedule, or `null`.
 * @returns {string|null} The currency code, or `null` when unknown.
 */
export function sourceCurrency(accounts, sourceId, schedule) {
  return findAccount(accounts, sourceId)?.currency ?? schedule?.currency ?? null;
}

/**
 * Build the option text of an account.
 *
 * @param {object} account - The account.
 * @param {boolean} eligible - Whether it is eligible.
 * @returns {string} The name, suffixed when archived or unavailable.
 */
function optionText(account, eligible) {
  if (account.archived_at) return `${account.name} (archived)`;

  return eligible ? account.name : `${account.name} (unavailable)`;
}

/**
 * Build the options of an account select: the eligible accounts plus the schedule's current one.
 *
 * @param {Array<object>} accounts - The loaded accounts.
 * @param {Function} isEligible - Tells whether an account may be chosen.
 * @param {object|null|undefined} current - The schedule's current account (`null` when
 *   unavailable, `undefined` on the new form).
 * @returns {{groups: Array<object>, extra: Array<Array<string>>, placeholder: string}} The
 *   grouped options, the current account when it was not loaded, and the empty option's label.
 */
function accountOptions(accounts, isEligible, current) {
  const listed = accounts.filter((account) => isEligible(account) || account.id === current?.id);
  const groups = groupDestinations(listed).map((group) => ({
    label: group.label,
    options: group.accounts.map((account) => [String(account.id), optionText(account, isEligible(account))]),
  }));
  const shown = groups.some((group) => group.options.some(([value]) => value === String(current?.id)));
  const suffix = current?.archived ? '' : ' (unavailable)';

  return {
    groups,
    extra: current && !shown ? [[String(current.id), `${accountLabel(current)}${suffix}`]] : [],
    placeholder: current === null ? accountLabel(null) : PLACEHOLDER,
  };
}

/**
 * Build the source select options.
 *
 * @param {Array<object>} accounts - The loaded accounts.
 * @param {object|null} schedule - The edited schedule, or `null`.
 * @returns {object} The options (see {@link accountOptions}).
 */
export function sourceOptions(accounts, schedule) {
  return accountOptions(accounts, isEligibleSource, schedule?.source_account);
}

/**
 * Build the destination select options.
 *
 * @param {Array<object>} accounts - The loaded accounts.
 * @param {object|null} schedule - The edited schedule, or `null`.
 * @param {number|string} sourceId - The chosen source id.
 * @returns {object} The options (see {@link accountOptions}).
 */
export function destinationOptions(accounts, schedule, sourceId) {
  const currency = sourceCurrency(accounts, sourceId, schedule);

  return accountOptions(
    accounts,
    (account) => isEligibleDestination(account, sourceId, currency),
    schedule?.destination_account,
  );
}

/**
 * Apply a source change, clearing a chosen destination that is no longer eligible.
 *
 * @param {object} fields - The form fields.
 * @param {string} sourceId - The new source value.
 * @param {Array<object>} accounts - The loaded accounts.
 * @param {object|null} schedule - The edited schedule, or `null`.
 * @returns {object} The new fields.
 */
export function applySourceChange(fields, sourceId, accounts, schedule) {
  const destination = findAccount(accounts, fields.destination_account_id);
  const currency = sourceCurrency(accounts, sourceId, schedule);
  const keep = destination && isEligibleDestination(destination, sourceId, currency);

  return {
    ...fields,
    source_account_id: sourceId,
    destination_account_id: keep ? fields.destination_account_id : '',
  };
}
