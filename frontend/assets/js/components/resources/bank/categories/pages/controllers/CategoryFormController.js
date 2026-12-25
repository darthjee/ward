import CategoriesClient from '../../../../../../client/bank/CategoriesClient.js';
import { contextHash } from '../../../../../../utils/context/ownerContext.js';
import { classifyError } from '../../../common/bankErrors.js';
import { navigate } from '../../../common/currentHash.js';
import { CATEGORIES_BASE } from '../../../common/sections.js';
import { changedCategoryFields, validateCategoryFields } from './categoryFields.js';

/**
 * Submit flow of the category create and edit forms.
 *
 * @description Validates on the client, sets `pending` while the request runs, then navigates to
 * the list. Errors: `404` → Not-found; `409 CATEGORY_NAME_TAKEN` → a field error on `name`
 * (values kept); session expired → nothing but the `pending` reset; anything else → the form
 * alert.
 */
export default class CategoryFormController {
  /**
   * Create a form controller.
   *
   * @param {object} options - Controller dependencies.
   * @param {object} options.context - The owner context.
   * @param {Function} options.setFieldErrors - Sets the per-field errors.
   * @param {Function} options.setSubmitError - Sets the form alert's error.
   * @param {Function} options.setPending - Sets the in-flight flag.
   * @param {Function} options.onNotFound - Called on a `404`.
   * @param {Function} [options.navigate] - Navigation override, for testability.
   * @param {typeof CategoriesClient} [options.client] - HTTP client override.
   */
  constructor({
    context, setFieldErrors, setSubmitError, setPending, onNotFound,
    navigate: navigateTo = navigate, client = CategoriesClient,
  }) {
    this.context = context;
    this.setFieldErrors = setFieldErrors;
    this.setSubmitError = setSubmitError;
    this.setPending = setPending;
    this.onNotFound = onNotFound;
    this.navigate = navigateTo;
    this.client = client;
  }

  /**
   * The categories list hash in the controller's context.
   *
   * @returns {string} The list hash.
   */
  listHash() {
    return contextHash(this.context, CATEGORIES_BASE);
  }

  /**
   * Validate and create a category, then go to the list.
   *
   * @param {{name: string, kind: string}} fields - The form fields.
   * @returns {Promise<void>} Resolves once handled.
   */
  async create(fields) {
    await this.submit(
      validateCategoryFields(fields),
      (body) => this.client.createCategory(this.context, body),
    );
  }

  /**
   * Validate and send only the changed fields, then go to the list. Nothing changed goes back to
   * the list without a request.
   *
   * @param {object} category - The loaded category.
   * @param {{name: string, kind: string}} fields - The form fields.
   * @returns {Promise<void>} Resolves once handled.
   */
  async update(category, fields) {
    const { errors, body } = validateCategoryFields(fields);
    const changes = body && changedCategoryFields(body, category);

    if (changes && Object.keys(changes).length === 0) {
      this.setFieldErrors({});
      this.navigate(this.listHash());
      return;
    }

    await this.submit(
      { errors, body: changes },
      (patch) => this.client.updateCategory(this.context, category.id, patch),
    );
  }

  /**
   * Run a validated submission.
   *
   * @param {{errors: object, body: (object|null)}} validation - The client-side validation.
   * @param {Function} request - Called with the body.
   * @returns {Promise<void>} Resolves once handled.
   */
  async submit({ errors, body }, request) {
    this.setFieldErrors(errors);

    if (!body) {
      return;
    }

    this.setSubmitError(null);
    this.setPending(true);

    try {
      await request(body);

      this.navigate(this.listHash());
    } catch (error) {
      this.handleError(error);
    }
  }

  /**
   * Handle a failed request (see the class description).
   *
   * @param {Error} error - The error thrown by the client.
   * @returns {void} Nothing.
   */
  handleError(error) {
    const classified = classifyError(error);

    this.setPending(false);

    if (classified.kind === 'sessionExpired') {
      return;
    }

    if (classified.kind === 'notFound') {
      this.onNotFound();
      return;
    }

    if (classified.code === 'CATEGORY_NAME_TAKEN') {
      this.setFieldErrors({ name: classified.message });
      return;
    }

    this.setSubmitError(classified);
  }
}
