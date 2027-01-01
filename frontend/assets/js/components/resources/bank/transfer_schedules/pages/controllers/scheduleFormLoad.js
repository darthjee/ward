import BankClient from '../../../../../../client/bank/BankClient.js';
import TransferSchedulesClient from '../../../../../../client/bank/TransferSchedulesClient.js';
import { buildLoadEffect, runLoad } from '../../../common/runLoad.js';
import { DESTINATION_GROUPS } from '../../../common/transfers/controllers/transferDestinations.js';

/**
 * Load what the schedule form needs: the accounts (archived included, so that an archived
 * current account keeps its currency and label) and, on edit, the schedule.
 *
 * @param {object} context - The owner context.
 * @param {string|undefined} scheduleId - The schedule id (`undefined` on the new form).
 * @param {{bank: typeof BankClient, schedules: typeof TransferSchedulesClient}} clients - HTTP
 *   clients.
 * @returns {Promise<{accounts: Array<object>, schedule: (object|null|undefined)}>} The data
 *   (`schedule` is `null` on the new form).
 */
async function fetchScheduleForm(context, scheduleId, { bank, schedules }) {
  const [response, ...lists] = await Promise.all([
    scheduleId === undefined ? null : schedules.getSchedule(context, scheduleId),
    ...[...DESTINATION_GROUPS.keys()]
      .map((type) => bank.listAccounts(context, { type, archived: true })),
  ]);

  return {
    accounts: lists.flat().filter(Boolean),
    schedule: response === null ? null : response?.transfer_schedule,
  };
}

/**
 * Build the load effect of the schedule form. Exported so specs can run it without a React
 * renderer.
 *
 * @param {object} context - The owner context.
 * @param {string|undefined} scheduleId - The schedule id (`undefined` on the new form).
 * @param {{onLoaded: Function, onNotFound: Function, onError: Function}} callbacks - Outcome
 *   callbacks (see `runLoad`).
 * @param {{bank: typeof BankClient, schedules: typeof TransferSchedulesClient}} [clients] - HTTP
 *   client overrides.
 * @returns {Function} Effect callback, returning a cleanup that drops late answers.
 */
export function buildScheduleFormLoadEffect(
  context,
  scheduleId,
  callbacks,
  clients = { bank: BankClient, schedules: TransferSchedulesClient },
) {
  return buildLoadEffect((isActive) => runLoad(
    () => fetchScheduleForm(context, scheduleId, clients),
    callbacks,
    isActive,
  ));
}
