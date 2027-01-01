/** Display label of each schedule status. */
export const STATUS_LABELS = new Map([
  ['active', 'Active'],
  ['paused', 'Paused'],
  ['stopped', 'Stopped'],
]);

/** Display label of each frequency. */
export const FREQUENCY_LABELS = new Map([
  ['monthly', 'Monthly'],
  ['yearly', 'Yearly'],
]);

/** Display label of each occurrence state. */
export const STATE_LABELS = new Map([
  ['generated', 'Generated'],
  ['skipped', 'Skipped'],
  ['suppressed', 'Not generated'],
  ['failed', 'Failed'],
]);

/** Display label of each `blocked_reason`. */
export const BLOCKED_LABELS = new Map([
  ['account_archived', 'An account is archived'],
  ['account_unavailable', 'An account is unavailable'],
  ['currency_mismatch', 'The account currencies no longer match'],
]);

/** Display label of each occurrence reason. */
export const REASON_LABELS = new Map([
  ...BLOCKED_LABELS,
  ['write_failed', 'The transfer could not be saved'],
]);

/**
 * Read the display label of a schedule status.
 *
 * @param {string|null} status - The API status.
 * @returns {string} The label, or "Unknown status".
 */
export function statusLabel(status) {
  return STATUS_LABELS.get(status) ?? 'Unknown status';
}

/**
 * Read the display label of a frequency.
 *
 * @param {string|null} frequency - The API frequency.
 * @returns {string} The label, or "Unknown frequency".
 */
export function frequencyLabel(frequency) {
  return FREQUENCY_LABELS.get(frequency) ?? 'Unknown frequency';
}

/**
 * Read the display label of an occurrence state.
 *
 * @param {string|null} state - The API state.
 * @returns {string} The label, or "Unknown state".
 */
export function stateLabel(state) {
  return STATE_LABELS.get(state) ?? 'Unknown state';
}

/**
 * Read the display label of an occurrence reason.
 *
 * @param {string|null} reason - The API reason code.
 * @returns {string} The label, `''` without a reason, or "Unknown reason".
 */
export function reasonLabel(reason) {
  return reason ? REASON_LABELS.get(reason) ?? 'Unknown reason' : '';
}

/**
 * Read the warning of a schedule's `blocked_reason`.
 *
 * @param {string|null} reason - The API blocked reason.
 * @returns {string} The label, `''` when not blocked, or "Blocked".
 */
export function blockedLabel(reason) {
  return reason ? BLOCKED_LABELS.get(reason) ?? 'Blocked' : '';
}

/**
 * Read the label of a schedule's account.
 *
 * @param {{name: string, archived: boolean}|null} account - The API account, or `null`.
 * @returns {string} The name, suffixed "(archived)" when so, or "Unavailable account".
 */
export function accountLabel(account) {
  if (!account) return 'Unavailable account';

  return account.archived ? `${account.name} (archived)` : account.name;
}

/**
 * Read the title of a schedule.
 *
 * @param {object} schedule - The API schedule.
 * @returns {string} The description, else "source → destination".
 */
export function scheduleTitle(schedule) {
  return schedule.description
    || `${accountLabel(schedule.source_account)} → ${accountLabel(schedule.destination_account)}`;
}
