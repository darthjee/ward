import ApiClient from '../api/ApiClient.js';
import { whitelist } from './accountBodies.js';
import { contextPath } from '../../utils/context/ownerContext.js';

/** The only keys a bill-reminder preference update may send. */
export const REMINDER_FIELDS = ['enabled', 'in_app_enabled', 'lead_days'];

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
 * Build the context-aware path of the in-app reminder inbox.
 *
 * @param {object} context - The owner context.
 * @param {string} suffix - The rest of the path, starting at the extension or the id.
 * @returns {string} The API path.
 */
function notificationsPath(context, suffix) {
  return contextPath(context, `/bank/reminder-notifications${suffix}`);
}

/**
 * HTTP calls for the bill-reminder preferences and inbox, spread
 * into {@link BankClient}.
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
   * @returns {Promise<{enabled: boolean, in_app_enabled: boolean, lead_days: number}|undefined>} The
   *   preferences.
   */
  async getReminders(context) {
    return ApiClient.getJson(remindersPath(context));
  },

  /**
   * Update the bill-reminder preferences.
   *
   * @param {object} context - The owner context.
   * @param {{enabled: boolean, in_app_enabled: boolean, lead_days: number}} attrs - The fields to
   *   change; `lead_days` is an integer (`3`, `7` or `14`). Other keys are never sent.
   * @returns {Promise<{enabled: boolean, in_app_enabled: boolean, lead_days: number}|undefined>}
   *   The saved preferences.
   */
  async updateReminders(context, attrs) {
    return ApiClient.patchJson(remindersPath(context), whitelist(attrs, REMINDER_FIELDS));
  },

  /**
   * Fetch one page of the in-app reminder inbox, newest first.
   *
   * @param {object} context - The owner context.
   * @param {number} [page] - The 1-based page.
   * @returns {Promise<object|undefined>} `{ notifications, pagination }`; each item is
   *   `{ id, bill_name, account_name, nominal_date, amount, currency, read }`.
   */
  async listReminderNotifications(context, page = 1) {
    const query = new URLSearchParams({ page: String(page) });

    return ApiClient.getJson(notificationsPath(context, `.json?${query}`));
  },

  /**
   * Mark one inbox item as read.
   *
   * @param {object} context - The owner context.
   * @param {number|string} id - The notification id.
   * @returns {Promise<object|undefined>} The updated item.
   */
  async markReminderNotificationRead(context, id) {
    return ApiClient.patchJson(notificationsPath(context, `/${id}.json`), { read: true });
  },
};

export default RemindersClient;
