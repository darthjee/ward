import BankClient from '../../../../../../client/bank/BankClient.js';
import { PERSONAL } from '../../../../../../utils/context/ownerContext.js';
import { classifyError } from '../../../common/bankErrors.js';

/**
 * Controller of the in-app reminder inbox: marks items as read, tracking the pending ones by id.
 */
export default class ReminderNotificationsController {
  pending = new Set();

  /**
   * Create a reminder inbox controller.
   *
   * @param {{setPendingIds: Function, setMarkError: Function, reload: Function}} callbacks - State
   *   setters and the reload of the current page.
   * @param {typeof BankClient} [client] - Bank HTTP client override, for testability.
   */
  constructor(callbacks, client = BankClient) {
    this.callbacks = callbacks;
    this.client = client;
  }

  /**
   * Mark one item as read, then reload the current page.
   *
   * @description Does nothing while the same id is pending. A failure (a `404` included) shows a
   * dismissible error and reloads nothing; an expired session or an empty answer shows nothing.
   * @param {number} id - The notification id.
   * @returns {Promise<void>} Resolves once the request finishes; never rejects.
   */
  async markRead(id) {
    if (this.pending.has(id)) {
      return;
    }

    this.clearError();
    this.#setPending(id, true);

    try {
      if (await this.client.markReminderNotificationRead(PERSONAL, id)) {
        this.callbacks.reload();
      }
    } catch (error) {
      this.#fail(error);
    } finally {
      this.#setPending(id, false);
    }
  }

  /**
   * Remove the mark error.
   *
   * @returns {void} Nothing.
   */
  clearError() {
    this.callbacks.setMarkError(null);
  }

  #setPending(id, pending) {
    if (pending) {
      this.pending.add(id);
    } else {
      this.pending.delete(id);
    }

    this.callbacks.setPendingIds(new Set(this.pending));
  }

  #fail(error) {
    const classified = classifyError(error);

    if (classified.kind !== 'sessionExpired') {
      // Shown as dismissible whatever the failure; `BankErrorAlert` would hide a `notFound`.
      this.callbacks.setMarkError({ ...classified, kind: 'transient' });
    }
  }
}
