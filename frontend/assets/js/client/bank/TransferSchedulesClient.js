import ApiClient from '../api/ApiClient.js';
import { whitelist } from './accountBodies.js';
import { contextPath } from '../../utils/context/ownerContext.js';

/** The only keys a schedule update may send (owner fields are never sent). */
export const TRANSFER_SCHEDULE_UPDATE_FIELDS = [
  'source_account_id', 'destination_account_id', 'amount', 'description', 'notes', 'due_day',
  'due_month', 'starts_on', 'ends_on',
];

/** The only keys a schedule create may send: the update keys plus the fixed `frequency`. */
export const TRANSFER_SCHEDULE_FIELDS = [...TRANSFER_SCHEDULE_UPDATE_FIELDS, 'frequency'];

/**
 * Build the context-aware path of a schedule.
 *
 * @param {object} context - The owner context.
 * @param {number|string} id - The schedule id.
 * @param {string} [suffix] - A path suffix, e.g. `/pause`.
 * @returns {string} The API path, with the `.json` suffix.
 */
function schedulePath(context, id, suffix = '') {
  return contextPath(context, `/bank/transfer-schedules/${id}${suffix}.json`);
}

/**
 * HTTP client for the recurring transfer schedules and their occurrences, in both owner
 * contexts.
 *
 * @description Every method takes the owner context first and builds its path through
 * `contextPath` (`/bank/...` for Personal, `/orgs/:orgId/bank/...` for an organization). Bodies
 * are whitelisted; `null` is kept (it clears a field) and `undefined` dropped. Every method may
 * resolve `undefined` when the session turned out to be expired (see {@link ApiClient}).
 */
const TransferSchedulesClient = {
  /**
   * Fetch one page of the schedules.
   *
   * @param {object} context - The owner context.
   * @param {number} [page] - The 1-based page.
   * @returns {Promise<{transfer_schedules: Array<object>, pagination: object}|undefined>} The page.
   */
  async listSchedules(context, page = 1) {
    return ApiClient.getJson(contextPath(context, `/bank/transfer-schedules.json?page=${page}`));
  },

  /**
   * Fetch one schedule.
   *
   * @param {object} context - The owner context.
   * @param {number|string} id - The schedule id.
   * @returns {Promise<{transfer_schedule: object}|undefined>} The schedule.
   */
  async getSchedule(context, id) {
    return ApiClient.getJson(schedulePath(context, id));
  },

  /**
   * Create a schedule.
   *
   * @param {object} context - The owner context.
   * @param {object} attrs - The `snake_case` schedule fields.
   * @returns {Promise<{transfer_schedule: object}|undefined>} The created schedule.
   */
  async createSchedule(context, attrs) {
    return ApiClient.postJson(
      contextPath(context, '/bank/transfer-schedules.json'), whitelist(attrs, TRANSFER_SCHEDULE_FIELDS),
    );
  },

  /**
   * Update a schedule.
   *
   * @param {object} context - The owner context.
   * @param {number|string} id - The schedule id.
   * @param {object} attrs - The `snake_case` fields to change (`null` clears a field).
   * @returns {Promise<{transfer_schedule: object}|undefined>} The updated schedule.
   */
  async updateSchedule(context, id, attrs) {
    return ApiClient.patchJson(
      schedulePath(context, id), whitelist(attrs, TRANSFER_SCHEDULE_UPDATE_FIELDS),
    );
  },

  /**
   * Delete a schedule (generated transfers are kept).
   *
   * @param {object} context - The owner context.
   * @param {number|string} id - The schedule id.
   * @returns {Promise<object|undefined>} The (empty) response body.
   */
  async deleteSchedule(context, id) {
    return ApiClient.deleteJson(schedulePath(context, id));
  },

  /**
   * Pause a schedule.
   *
   * @param {object} context - The owner context.
   * @param {number|string} id - The schedule id.
   * @returns {Promise<{transfer_schedule: object}|undefined>} The schedule.
   */
  async pauseSchedule(context, id) {
    return ApiClient.postJson(schedulePath(context, id, '/pause'), {});
  },

  /**
   * Resume a paused schedule.
   *
   * @param {object} context - The owner context.
   * @param {number|string} id - The schedule id.
   * @returns {Promise<{transfer_schedule: object}|undefined>} The schedule.
   */
  async resumeSchedule(context, id) {
    return ApiClient.postJson(schedulePath(context, id, '/resume'), {});
  },

  /**
   * Stop a schedule for good.
   *
   * @param {object} context - The owner context.
   * @param {number|string} id - The schedule id.
   * @returns {Promise<{transfer_schedule: object}|undefined>} The schedule.
   */
  async stopSchedule(context, id) {
    return ApiClient.postJson(schedulePath(context, id, '/stop'), {});
  },

  /**
   * Fetch one page of a schedule's occurrence history (newest nominal date first).
   *
   * @param {object} context - The owner context.
   * @param {number|string} id - The schedule id.
   * @param {number} [page] - The 1-based page.
   * @returns {Promise<{occurrences: Array<object>, pagination: object}|undefined>} The page.
   */
  async listOccurrences(context, id, page = 1) {
    return ApiClient.getJson(
      contextPath(context, `/bank/transfer-schedules/${id}/occurrences.json?page=${page}`),
    );
  },

  /**
   * Skip one nominal occurrence.
   *
   * @param {object} context - The owner context.
   * @param {number|string} id - The schedule id.
   * @param {string} nominalDate - The occurrence's `YYYY-MM-DD` nominal date.
   * @returns {Promise<{occurrence: object}|undefined>} The skipped occurrence.
   */
  async skipOccurrence(context, id, nominalDate) {
    return ApiClient.postJson(schedulePath(context, id, `/occurrences/${nominalDate}/skip`), {});
  },

  /**
   * Remove the skip of one nominal occurrence.
   *
   * @param {object} context - The owner context.
   * @param {number|string} id - The schedule id.
   * @param {string} nominalDate - The occurrence's `YYYY-MM-DD` nominal date.
   * @returns {Promise<object|undefined>} The (empty) response body.
   */
  async unskipOccurrence(context, id, nominalDate) {
    return ApiClient.deleteJson(schedulePath(context, id, `/occurrences/${nominalDate}/skip`));
  },
};

export default TransferSchedulesClient;
