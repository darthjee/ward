import { classifyError } from '../../common/bankErrors.js';

/** Readable message of each error code of the schedule routes. */
export const ERROR_MESSAGES = new Map([
  ['ACCOUNT_NOT_FOUND', 'One of the accounts cannot be used. Choose an active account.'],
  ['CURRENCY_MISMATCH', 'The accounts must share a currency. If it changed, enter the amount again.'],
  ['TRANSFER_SAME_ACCOUNT', 'The source and destination must be different accounts.'],
  ['ACCOUNT_ARCHIVED', 'The source account is archived.'],
  ['TRANSFER_SCHEDULE_LIMIT', 'There are already 100 scheduled transfers that are not stopped. Stop or delete one first.'],
  ['SCHEDULE_STOPPED', 'This scheduled transfer is stopped and can no longer be changed.'],
  ['INVALID_OCCURRENCE', 'That date can no longer be skipped.'],
  ['OCCURRENCE_ALREADY_RECORDED', 'That period already has an outcome.'],
  ['OCCURRENCE_NOT_SKIPPED', 'That occurrence can no longer be unskipped.'],
  ['CONCURRENT_UPDATE', 'Another change happened at the same time. Please try again.'],
]);

/**
 * Classify an error of a schedule request, with a readable message for the known codes.
 *
 * @param {*} error - The caught error.
 * @returns {{kind: string, code: (string|undefined), message: string, messages: Array<string>}}
 *   The classification (see `classifyError`).
 */
export function classifyScheduleError(error) {
  const classified = classifyError(error);
  const message = ERROR_MESSAGES.get(classified.code);

  return message ? { ...classified, message, messages: [message] } : classified;
}
