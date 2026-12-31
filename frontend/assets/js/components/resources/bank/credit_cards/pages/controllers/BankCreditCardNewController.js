import BankCreditCardFormController from './BankCreditCardFormController.js';

/**
 * Controller for the New card page.
 */
export default class BankCreditCardNewController extends BankCreditCardFormController {
  /**
   * Validate and create the card, then go to its detail page.
   *
   * @param {object} fields - Current form field values.
   * @returns {Promise<void>} Resolves once submission handling finishes.
   */
  async handleSubmit(fields) {
    await this.create(fields);
  }
}
