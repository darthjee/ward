import CategoriesClient from '../../../../../../client/bank/CategoriesClient.js';
import { classifyError } from '../../../common/bankErrors.js';

/**
 * Controller of the category row actions: archive, unarchive and delete.
 *
 * @description `pending` is set while a request is in flight (every row button is disabled).
 * Success and a `404` (deleted elsewhere) reload the list; if the list itself answers `404` the
 * page shows Not-found. A `409` (`CATEGORY_HAS_TRANSACTIONS`, `CATEGORY_NAME_TAKEN`) and a
 * `403` show the message in the page alert; network / 5xx show it with a Retry that repeats the
 * action; a session-expired failure shows nothing.
 */
export default class CategoryActionsController {
  /**
   * Create a row actions controller.
   *
   * @param {object} options - Controller dependencies.
   * @param {object} options.context - The owner context.
   * @param {Function} options.setPending - Sets the in-flight flag.
   * @param {Function} options.setError - Sets the page alert's classified error.
   * @param {Function} options.setConfirm - Sets the category awaiting delete confirmation.
   * @param {Function} options.reload - Reloads the list.
   * @param {typeof CategoriesClient} [options.client] - HTTP client override.
   */
  constructor({
    context, setPending, setError, setConfirm, reload, client = CategoriesClient,
  }) {
    this.context = context;
    this.setPending = setPending;
    this.setError = setError;
    this.setConfirm = setConfirm;
    this.reload = reload;
    this.client = client;
  }

  /**
   * Archive a category.
   *
   * @param {object} category - The category.
   * @returns {Promise<void>} Resolves once handled.
   */
  archive(category) {
    return this.run(() => this.client.archiveCategory(this.context, category.id));
  }

  /**
   * Unarchive a category.
   *
   * @param {object} category - The category.
   * @returns {Promise<void>} Resolves once handled.
   */
  unarchive(category) {
    return this.run(() => this.client.unarchiveCategory(this.context, category.id));
  }

  /**
   * Delete a category (after confirmation).
   *
   * @param {object} category - The category.
   * @returns {Promise<void>} Resolves once handled.
   */
  delete(category) {
    return this.run(() => this.client.deleteCategory(this.context, category.id));
  }

  /**
   * Run an action.
   *
   * @param {Function} request - Sends the request.
   * @returns {Promise<void>} Resolves once handled.
   */
  async run(request) {
    this.setPending(true);
    this.setError(null);

    try {
      await request();

      this.finish();
      this.reload();
    } catch (error) {
      this.finish();
      this.handleError(error, () => this.run(request));
    }
  }

  /**
   * Clear the in-flight flag and close the confirmation.
   *
   * @returns {void} Nothing.
   */
  finish() {
    this.setPending(false);
    this.setConfirm(null);
  }

  /**
   * Handle a failed action (see the class description).
   *
   * @param {Error} error - The error thrown by the client.
   * @param {Function} retry - Re-runs the action.
   * @returns {void} Nothing.
   */
  handleError(error, retry) {
    const classified = classifyError(error);

    if (classified.kind === 'sessionExpired') {
      return;
    }

    if (classified.kind === 'notFound') {
      this.reload();
      return;
    }

    this.setError(classified.kind === 'transient' ? { ...classified, retry } : classified);
  }
}

/**
 * Build the row action handlers of the list page.
 *
 * @param {CategoryActionsController} controller - The actions controller.
 * @param {{confirm: (object|null), actionError: (object|null)}} state - The category awaiting
 *   delete confirmation and the current action error.
 * @returns {{onArchive: Function, onUnarchive: Function, onDelete: Function,
 *   onConfirmDelete: Function, onCancelDelete: Function, onRetryAction: Function,
 *   onDismissAction: Function}} The handlers.
 */
export function buildCategoryActionHandlers(controller, { confirm, actionError }) {
  return {
    onArchive: (category) => controller.archive(category),
    onUnarchive: (category) => controller.unarchive(category),
    onDelete: (category) => controller.setConfirm(category),
    onConfirmDelete: () => controller.delete(confirm),
    onCancelDelete: () => controller.setConfirm(null),
    onRetryAction: () => actionError?.retry?.(),
    onDismissAction: () => controller.setError(null),
  };
}
