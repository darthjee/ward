import BankClient from '../../../../../client/bank/BankClient.js';
import { isSessionExpired } from '../../../../../client/api/isSessionExpired.js';
import { PERSONAL } from '../../../../../utils/context/ownerContext.js';

/**
 * Tell whether a draft of the reminder preferences differs from the loaded ones.
 *
 * @description Nothing is considered changed while the preferences are not loaded.
 * @param {{enabled: boolean, inAppEnabled: boolean, leadDays: number}} draft - The values on screen.
 * @param {({enabled: boolean, inAppEnabled: boolean, leadDays: number}|null)} baseline - The values last received.
 * @returns {boolean} `true` when there is something to save.
 */
export function hasChanges(draft, baseline) {
  return Boolean(baseline) && (draft.enabled !== baseline.enabled
    || draft.inAppEnabled !== baseline.inAppEnabled
    || draft.leadDays !== baseline.leadDays);
}

/**
 * Turn a response body into the page's preference fields, ignoring anything else.
 *
 * @param {{enabled: boolean, in_app_enabled: boolean, lead_days: number}} body - The response body.
 * @returns {{enabled: boolean, inAppEnabled: boolean, leadDays: number}} The preferences.
 */
function toPreferences(body) {
  return {
    enabled: body.enabled,
    inAppEnabled: body.in_app_enabled,
    leadDays: body.lead_days,
  };
}

/**
 * Find the validation message about `lead_days` in a `400` error.
 *
 * @param {Error} error - The error thrown while saving.
 * @returns {string|undefined} The message, or `undefined` when there is none.
 */
function leadDaysMessage(error) {
  return error.status === 400
    ? error.details?.find((detail) => detail.startsWith('lead_days'))
    : undefined;
}

/**
 * Controller of the bill-reminder settings: loads the Personal preferences and saves the changes
 * made against them.
 */
export default class BillReminderSettingsController {
  baseline = null;

  saving = false;

  /**
   * Create a bill-reminder settings controller.
   *
   * @param {Function} setState - React state setter for the section's state object.
   * @param {typeof BankClient} [client] - Bank HTTP client override, for testability.
   */
  constructor(setState, client = BankClient) {
    this.setState = setState;
    this.client = client;
  }

  /**
   * Load the preferences; they become both the draft and the baseline. A failure shows the
   * error and leaves the baseline empty; a session-expired rejection shows nothing.
   *
   * @returns {Promise<void>} Resolves once loading finishes; never rejects.
   */
  async load() {
    try {
      this.#apply(await this.client.getReminders(PERSONAL));
    } catch (error) {
      this.#fail(error);
    } finally {
      this.#patch({ loading: false });
    }
  }

  /**
   * Save the draft. Does nothing when not loaded, already saving or unchanged. A failure keeps
   * the draft and the baseline.
   *
   * @param {{enabled: boolean, inAppEnabled: boolean, leadDays: number}} draft - The values on screen.
   * @returns {Promise<void>} Resolves once saving finishes; never rejects.
   */
  async save(draft) {
    if (this.saving || !hasChanges(draft, this.baseline)) {
      return;
    }

    this.saving = true;
    this.#patch({ saving: true, fieldErrors: {}, submitError: null, success: false });

    try {
      const body = await this.client.updateReminders(
        PERSONAL,
        { enabled: draft.enabled, in_app_enabled: draft.inAppEnabled, lead_days: draft.leadDays },
      );

      this.#apply(body, { success: true });
    } catch (error) {
      this.#fail(error);
    } finally {
      this.saving = false;
      this.#patch({ saving: false });
    }
  }

  /**
   * Apply an edit to the draft, clearing the success confirmation and the field errors.
   *
   * @param {{enabled: (boolean|undefined), inAppEnabled: (boolean|undefined),
   *   leadDays: (number|undefined)}} changes - The edited values.
   * @returns {void} Nothing.
   */
  edit(changes) {
    this.#patch({ ...changes, success: false, fieldErrors: {} });
  }

  #patch(changes) {
    this.setState((current) => ({ ...current, ...changes }));
  }

  #apply(body, extra = {}) {
    if (!body) {
      return;
    }

    const preferences = toPreferences(body);

    this.baseline = preferences;
    this.#patch({ ...preferences, baseline: preferences, ...extra });
  }

  #fail(error) {
    if (isSessionExpired(error)) {
      return;
    }

    const leadDays = leadDaysMessage(error);

    this.#patch(leadDays ? { fieldErrors: { leadDays } } : { submitError: error.message });
  }
}
