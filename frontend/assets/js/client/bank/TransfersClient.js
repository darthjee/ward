import ApiClient from '../api/ApiClient.js';
import { accountPath, whitelist } from './accountBodies.js';

/** The only keys a transfer creation may send (the source account is in the path). */
export const TRANSFER_FIELDS = ['destination_account_id', 'amount', 'date', 'description', 'notes'];

/**
 * Trim an optional text, turning a blank one into `undefined` so that it is omitted.
 *
 * @param {string|undefined} text - The typed text.
 * @returns {string|undefined} The trimmed text, or `undefined` when blank.
 */
function optionalText(text) {
  return text?.trim() || undefined;
}

/**
 * Build the context-aware path of a transaction's transfer sub-resource.
 *
 * @param {object} context - The owner context.
 * @param {number|string} accountId - The account id.
 * @param {number|string} transactionId - The transaction id.
 * @returns {string} The API path, with the `.json` suffix.
 */
function transferPath(context, accountId, transactionId) {
  return accountPath(context, accountId, `/transactions/${transactionId}/transfer`);
}

/**
 * HTTP calls for linked transfers, spread into {@link BankClient}.
 *
 * @description Every method takes the owner context first. The body is whitelisted to
 * {@link TRANSFER_FIELDS}; a blank `description` / `notes` is omitted. Every method may resolve
 * `undefined` when the session turned out to be expired (see {@link ApiClient}).
 */
const TransfersClient = {
  /**
   * Create a linked transfer out of an account.
   *
   * @param {object} context - The owner context.
   * @param {number|string} sourceAccountId - The source account id.
   * @param {object} attrs - `destination_account_id`, `amount`, `date` and the optional
   *   `description` and `notes`.
   * @returns {Promise<object|undefined>} The created `{ transfer }`.
   */
  async createTransfer(context, sourceAccountId, attrs) {
    const normalized = {
      ...attrs,
      description: optionalText(attrs?.description),
      notes: optionalText(attrs?.notes),
    };

    return ApiClient.postJson(
      accountPath(context, sourceAccountId, '/transfers'),
      whitelist(normalized, TRANSFER_FIELDS),
    );
  },

  /**
   * Link an existing transaction to a counterpart transaction on another account, as a transfer.
   *
   * @param {object} context - The owner context.
   * @param {number|string} accountId - The path transaction's account id.
   * @param {number|string} transactionId - The path transaction id.
   * @param {number} counterpartTransactionId - The counterpart transaction id.
   * @returns {Promise<object|undefined>} The created `{ transfer }`.
   */
  async linkTransfer(context, accountId, transactionId, counterpartTransactionId) {
    return ApiClient.postJson(
      transferPath(context, accountId, transactionId),
      { counterpart_transaction_id: counterpartTransactionId },
    );
  },

  /**
   * Unlink a transaction from its transfer, keeping both transactions.
   *
   * @param {object} context - The owner context.
   * @param {number|string} accountId - The transaction's account id.
   * @param {number|string} transactionId - The linked transaction id.
   * @returns {Promise<object|undefined>} The (empty) parsed `204` body.
   */
  async unlinkTransfer(context, accountId, transactionId) {
    return ApiClient.deleteJson(transferPath(context, accountId, transactionId));
  },
};

export default TransfersClient;
