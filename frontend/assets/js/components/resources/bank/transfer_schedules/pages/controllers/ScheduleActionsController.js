import TransferSchedulesClient from '../../../../../../client/bank/TransferSchedulesClient.js';
import { contextHash } from '../../../../../../utils/context/ownerContext.js';
import { navigate } from '../../../common/currentHash.js';
import { TRANSFER_SCHEDULES_BASE } from '../../../common/sections.js';
import { classifyScheduleError } from '../../common/scheduleErrors.js';

/**
 * Actions of the schedule detail page.
 *
 * @description Success reloads the schedule and history (Delete returns to the list). A `409`,
 * and any failed Skip / Unskip, reloads too, keeping the message apart from the load error. A
 * `404` reloads, so the reload shows Not-found. An expired session only resets `pending`.
 */
export default class ScheduleActionsController {
  /**
   * Create an actions controller.
   *
   * @param {object} options - Controller dependencies.
   * @param {object} options.context - The owner context.
   * @param {number|string} options.scheduleId - The schedule id.
   * @param {Function} options.setPending - Sets the in-flight flag.
   * @param {Function} options.setActionError - Sets the action's error.
   * @param {Function} options.setConfirm - Sets the action awaiting confirmation.
   * @param {Function} options.reload - Reloads the schedule and history (the load resets
   *   `pending`).
   * @param {Function} [options.navigate] - Navigation override, for testability.
   * @param {typeof TransferSchedulesClient} [options.client] - HTTP client override.
   */
  constructor({
    context, scheduleId, setPending, setActionError, setConfirm, reload,
    navigate: navigateTo = navigate, client = TransferSchedulesClient,
  }) {
    this.context = context;
    this.scheduleId = scheduleId;
    this.setPending = setPending;
    this.setActionError = setActionError;
    this.setConfirm = setConfirm;
    this.reload = reload;
    this.navigate = navigateTo;
    this.client = client;
  }

  /**
   * Pause the schedule.
   *
   * @returns {Promise<void>} Resolves once handled.
   */
  pause() {
    return this.run(() => this.client.pauseSchedule(this.context, this.scheduleId));
  }

  /**
   * Resume the schedule.
   *
   * @returns {Promise<void>} Resolves once handled.
   */
  resume() {
    return this.run(() => this.client.resumeSchedule(this.context, this.scheduleId));
  }

  /**
   * Stop the schedule.
   *
   * @returns {Promise<void>} Resolves once handled.
   */
  stop() {
    return this.run(() => this.client.stopSchedule(this.context, this.scheduleId));
  }

  /**
   * Delete the schedule, then go to the list.
   *
   * @returns {Promise<void>} Resolves once handled.
   */
  remove() {
    return this.run(
      () => this.client.deleteSchedule(this.context, this.scheduleId),
      { onDone: () => this.navigate(contextHash(this.context, TRANSFER_SCHEDULES_BASE)) },
    );
  }

  /**
   * Skip one occurrence.
   *
   * @param {string} nominalDate - The nominal date.
   * @returns {Promise<void>} Resolves once handled.
   */
  skip(nominalDate) {
    return this.run(
      () => this.client.skipOccurrence(this.context, this.scheduleId, nominalDate),
      { reloadOnError: true },
    );
  }

  /**
   * Unskip one occurrence.
   *
   * @param {string} nominalDate - The nominal date.
   * @returns {Promise<void>} Resolves once handled.
   */
  unskip(nominalDate) {
    return this.run(
      () => this.client.unskipOccurrence(this.context, this.scheduleId, nominalDate),
      { reloadOnError: true },
    );
  }

  /**
   * Run one action.
   *
   * @param {Function} request - Performs the request.
   * @param {{onDone: (Function|undefined), reloadOnError: (boolean|undefined)}} [options] -
   *   What follows success (a reload by default) and whether every failure reloads.
   * @returns {Promise<void>} Resolves once handled.
   */
  async run(request, { onDone = this.reload, reloadOnError = false } = {}) {
    this.setActionError(null);
    this.setPending(true);

    try {
      await request();
      this.setConfirm(null);
      onDone();
    } catch (error) {
      this.setConfirm(null);
      this.handleError(error, reloadOnError, () => this.run(request, { onDone, reloadOnError }));
    }
  }

  /**
   * Handle a failed action (see the class description).
   *
   * @param {Error} error - The error thrown by the client.
   * @param {boolean} reloadOnError - Whether every failure reloads.
   * @param {Function} retry - Runs the action again.
   * @returns {void} Nothing.
   */
  handleError(error, reloadOnError, retry) {
    const classified = classifyScheduleError(error);

    if (classified.kind === 'sessionExpired') {
      this.setPending(false);
      return;
    }

    const notFound = classified.kind === 'notFound';

    if (!notFound) {
      this.setActionError({ ...classified, retry });
    }

    if (notFound || reloadOnError || classified.kind === 'conflict') {
      this.reload();
      return;
    }

    this.setPending(false);
  }
}
