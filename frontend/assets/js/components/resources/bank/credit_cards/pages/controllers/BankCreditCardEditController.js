import BankCreditCardFormController from './BankCreditCardFormController.js';

/**
 * Controller for the Edit card page.
 *
 * @description See `AccountFormController#update`: an archived card sends only `name`, an
 * active one only its changed fields (and changed `credit_card` keys), and nothing changed goes
 * straight back to the detail.
 */
export default class BankCreditCardEditController extends BankCreditCardFormController {
  /**
   * Validate and update the card, then go to its detail page.
   *
   * @param {number|string} accountId - The account id.
   * @param {object} fields - Current form field values.
   * @param {object} account - The loaded card (the original values).
   * @returns {Promise<void>} Resolves once submission handling finishes.
   */
  async handleSubmit(accountId, fields, account) {
    await this.update(accountId, fields, account);
  }
}
