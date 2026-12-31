import AccountFormController from '../../../common/form/controllers/AccountFormController.js';
import { CREDIT_CARDS_BASE } from '../../../common/sections.js';
import {
  changedCreditCardFields,
  creditCardFieldsFromAccount,
  validateCreditCardFields,
} from './creditCardFormFields.js';

/**
 * Shared submit flow of the credit-card forms (create and edit), under the Credit cards section.
 *
 * @description Plugs the card fields into the shared account form flow: validation nests the
 * cycle and schedule fields as `credit_card`; an edit sends only the changed common fields and
 * the changed `credit_card` keys; requests go through the card client calls
 * (`type: "credit_card"` on create, never `type` on PATCH). Saving goes to
 * `<ui>/bank/credit-cards/:id`.
 */
export default class BankCreditCardFormController extends AccountFormController {
  /**
   * Create the controller under the Credit cards section.
   *
   * @param {object} options - Controller dependencies (see `AccountFormController`).
   */
  constructor(options) {
    super({ ...options, base: CREDIT_CARDS_BASE });
  }

  /**
   * Validate the card form.
   *
   * @param {object} fields - The form fields.
   * @param {{nameOnly: boolean}} [options] - `nameOnly` on an archived card.
   * @returns {{errors: object, body: (object|null)}} The field errors and, when valid, the body.
   */
  validate(fields, options) {
    return validateCreditCardFields(fields, options);
  }

  /**
   * Build the card form fields of a loaded card.
   *
   * @param {object} account - The credit-card account.
   * @returns {object} The form fields.
   */
  fieldsFrom(account) {
    return creditCardFieldsFromAccount(account);
  }

  /**
   * Keep the changed common fields and the changed `credit_card` keys.
   *
   * @param {object} body - The validated body.
   * @param {object} original - The body built from the loaded card.
   * @returns {object} The PATCH body.
   */
  changes(body, original) {
    return changedCreditCardFields(body, original);
  }

  /**
   * Create the card (`type: "credit_card"` with its `credit_card` object).
   *
   * @param {object} body - The validated body.
   * @returns {Promise<object>} The created card.
   */
  sendCreate(body) {
    return this.client.createCreditCard(this.context, body);
  }

  /**
   * Update the card (common fields and `credit_card`, never `type`).
   *
   * @param {number|string} accountId - The account id.
   * @param {object} body - The PATCH body.
   * @returns {Promise<object>} The updated card.
   */
  sendUpdate(accountId, body) {
    return this.client.updateCreditCard(this.context, accountId, body);
  }
}
