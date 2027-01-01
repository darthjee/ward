import TransferSchedulesClient from '../../../../../../client/bank/TransferSchedulesClient.js';
import { contextHash } from '../../../../../../utils/context/ownerContext.js';
import { navigate } from '../../../common/currentHash.js';
import { TRANSFER_SCHEDULES_BASE } from '../../../common/sections.js';
import { classifyScheduleError } from '../../common/scheduleErrors.js';
import { buildScheduleBody } from './scheduleFields.js';

/**
 * Submit flow of the schedule create and edit forms.
 *
 * @description Validates on the client, sets `pending` while the request runs, then opens the
 * detail page. Errors: `404` → Not-found; `409` on edit → reload, the message staying visible;
 * session expired → only the `pending` reset; anything else → the form alert, values kept.
 */
export default class ScheduleFormController {
  /**
   * Create a form controller.
   *
   * @param {object} options - Controller dependencies.
   * @param {object} options.context - The owner context.
   * @param {Function} options.setFieldErrors - Sets the per-field errors.
   * @param {Function} options.setSubmitError - Sets the form alert's error.
   * @param {Function} options.setPending - Sets the in-flight flag.
   * @param {Function} options.onNotFound - Called on a `404`.
   * @param {Function} [options.onConflict] - Called on a `409` of an edit (reloads the schedule).
   * @param {Function} [options.navigate] - Navigation override, for testability.
   * @param {typeof TransferSchedulesClient} [options.client] - HTTP client override.
   */
  constructor({
    context, setFieldErrors, setSubmitError, setPending, onNotFound, onConflict,
    navigate: navigateTo = navigate, client = TransferSchedulesClient,
  }) {
    this.context = context;
    this.setFieldErrors = setFieldErrors;
    this.setSubmitError = setSubmitError;
    this.setPending = setPending;
    this.onNotFound = onNotFound;
    this.onConflict = onConflict;
    this.navigate = navigateTo;
    this.client = client;
  }

  /**
   * The list hash in the controller's context.
   *
   * @returns {string} The hash.
   */
  listHash() {
    return contextHash(this.context, TRANSFER_SCHEDULES_BASE);
  }

  /**
   * The detail hash of a schedule.
   *
   * @param {number|string} id - The schedule id.
   * @returns {string} The hash.
   */
  detailHash(id) {
    return contextHash(this.context, `${TRANSFER_SCHEDULES_BASE}/${id}`);
  }

  /**
   * Validate and create a schedule, then open it.
   *
   * @param {object} fields - The form fields.
   * @param {string|null} currency - The chosen source's currency.
   * @returns {Promise<void>} Resolves once handled.
   */
  async create(fields, currency) {
    await this.submit(
      buildScheduleBody(fields, { currency }),
      (body) => this.client.createSchedule(this.context, body),
    );
  }

  /**
   * Validate and send only the changed fields, then open the schedule. Nothing changed opens it
   * without a request.
   *
   * @param {object} schedule - The loaded schedule.
   * @param {object} fields - The form fields.
   * @param {string|null} currency - The chosen source's currency.
   * @returns {Promise<void>} Resolves once handled.
   */
  async update(schedule, fields, currency) {
    const validation = buildScheduleBody(fields, { schedule, currency });

    if (validation.body && Object.keys(validation.body).length === 0) {
      this.setFieldErrors({});
      this.navigate(this.detailHash(schedule.id));
      return;
    }

    await this.submit(
      validation,
      (body) => this.client.updateSchedule(this.context, schedule.id, body),
      true,
    );
  }

  /**
   * Run a validated submission.
   *
   * @param {{errors: object, body: (object|null)}} validation - The client-side validation.
   * @param {Function} request - Called with the body.
   * @param {boolean} [edit] - Whether this is an edit.
   * @returns {Promise<void>} Resolves once handled.
   */
  async submit({ errors, body }, request, edit = false) {
    this.setFieldErrors(errors);

    if (!body) {
      return;
    }

    this.setSubmitError(null);
    this.setPending(true);

    try {
      const response = await request(body);

      if (!response) {
        this.setPending(false);
        return;
      }

      this.navigate(this.detailHash(response.transfer_schedule.id));
    } catch (error) {
      this.handleError(error, edit);
    }
  }

  /**
   * Handle a failed request (see the class description).
   *
   * @param {Error} error - The error thrown by the client.
   * @param {boolean} edit - Whether this is an edit.
   * @returns {void} Nothing.
   */
  handleError(error, edit) {
    const classified = classifyScheduleError(error);

    this.setPending(false);

    if (classified.kind === 'sessionExpired') {
      return;
    }

    if (classified.kind === 'notFound') {
      this.onNotFound();
      return;
    }

    this.setSubmitError(classified);

    if (edit && classified.kind === 'conflict') {
      this.onConflict?.();
    }
  }
}
