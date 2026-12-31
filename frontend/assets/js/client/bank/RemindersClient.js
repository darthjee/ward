import ApiClient from '../api/ApiClient.js';
import { whitelist } from './accountBodies.js';
import { contextPath } from '../../utils/context/ownerContext.js';

/** The only keys a bill-reminder preference update may send. */
export const REMINDER_FIELDS = ['enabled', 'lead_days'];

/**
 * Build the context-aware path of the bill-reminder preferences.
 *
 * @param {object} context - The owner context.
 * @returns {string} The API path, with the `.json` suffix.
 */
function remindersPath(context) {
  return contextPath(context, '/bank/reminders.json');
}

/**
 * HTTP calls for the bill-reminder preferences, spread into {@link BankClient}.
 *
 * @description Every method takes the owner context first; the backend only serves Personal
 * (`404` under `/orgs/:orgId`). Every method may resolve `undefined` when the session turned out
 * to be expired (see {@link ApiClient}).
 */
const RemindersClient = {
  /**
   * Fetch the bill-reminder preferences.
   *
   * @param {object} context - The owner context.
   * @returns {Promise<{enabled: boolean, lead_days: number}|undefined>} The preferences.
   */
  async getReminders(context) {
    return ApiClient.getJson(remindersPath(context));
  },

  /**
   * Update the bill-reminder preferences.
   *
   * @param {object} context - The owner context.
   * @param {{enabled: boolean, lead_days: number}} attrs - The fields to change; `lead_days` is
   *   an integer (`3`, `7` or `14`). Other keys are never sent.
   * @returns {Promise<{enabled: boolean, lead_days: number}|undefined>} The saved preferences.
   */
  async updateReminders(context, attrs) {
    return ApiClient.patchJson(remindersPath(context), whitelist(attrs, REMINDER_FIELDS));
  },
};

export default RemindersClient;
