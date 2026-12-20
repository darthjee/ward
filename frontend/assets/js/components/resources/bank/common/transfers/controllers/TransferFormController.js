import BankClient from '../../../../../../client/bank/BankClient.js';
import { parseAmount } from '../../amounts.js';
import { classifyError } from '../../bankErrors.js';
import { isAfterLocalToday, localToday } from '../../dates.js';
import { DESCRIPTION_MAX_LENGTH } from '../../detail/controllers/ledgerFormFields.js';

const DESTINATION_FIELD = 'destination_account_id';

/**
 * Where each error code is shown: on a field (`field`) or on the form alert, with the message
 * built from the source account. `clearValue` empties the field and reloads the destinations;
 * `reloadPage` reloads the account and its ledger.
 */
export const ERROR_PLACEMENTS = new Map([
  ['TRANSFER_SAME_ACCOUNT', { field: DESTINATION_FIELD, message: () => 'Choose a different account' }],
  ['ACCOUNT_NOT_FOUND', { field: DESTINATION_FIELD, message: () => 'Account not available', clearValue: true }],
  ['CURRENCY_MISMATCH', { field: DESTINATION_FIELD, message: (account) => `The destination must use ${account.currency}` }],
  ['ACCOUNT_ARCHIVED', { message: () => 'This account is archived', reloadPage: true }],
]);

/**
 * Build the initial transfer form state: closed, empty, dated today.
 *
 * @param {string} [today] - Local today, `YYYY-MM-DD`.
 * @returns {{open: boolean, values: object, errors: object, pending: boolean,
 *   error: (object|null)}} The form state.
 */
export function initialTransferForm(today = localToday()) {
  return {
    open: false,
    values: {
      destination_account_id: '', amount: '', date: today, description: '', notes: '',
    },
    errors: {},
    pending: false,
    error: null,
  };
}

/**
 * Validate the date: required, not after local today (the ledger date rule).
 *
 * @param {string} date - The `YYYY-MM-DD` date.
 * @param {Date} now - The current instant.
 * @returns {string|null} The error, or `null`.
 */
function dateError(date, now) {
  if (!date) {
    return 'Date is required';
  }

  return isAfterLocalToday(date, now) ? 'Date cannot be in the future' : null;
}

/**
 * Validate the optional description's length, ignoring surrounding spaces.
 *
 * @param {string} description - The raw description.
 * @returns {string|null} The error, or `null`.
 */
function descriptionError(description) {
  return String(description ?? '').trim().length > DESCRIPTION_MAX_LENGTH
    ? `Description must be at most ${DESCRIPTION_MAX_LENGTH} characters`
    : null;
}

/**
 * Validate the transfer form and build the request body.
 *
 * @description `description` and `notes` are passed as typed: `TransfersClient` trims them and
 * drops the blank ones.
 * @param {object} values - The form values.
 * @param {{currency: string}} account - The source account.
 * @param {Date} [now] - The current instant.
 * @returns {{errors: object, body: (object|null)}} The field errors and, when valid, the body.
 */
export function validateTransfer(values, account, now = new Date()) {
  const amount = parseAmount(values.amount, {
    currency: account.currency, allowNegative: false, allowZero: false,
  });
  const errors = Object.fromEntries([
    [DESTINATION_FIELD, values.destination_account_id ? null : 'Choose a destination account'],
    ['amount', amount.error ?? null],
    ['date', dateError(values.date, now)],
    ['description', descriptionError(values.description)],
  ].filter(([, error]) => error));

  if (Object.keys(errors).length) {
    return { errors, body: null };
  }

  return {
    errors,
    body: {
      destination_account_id: Number(values.destination_account_id),
      amount: amount.value,
      date: values.date,
      description: values.description,
      notes: values.notes,
    },
  };
}

/**
 * Controller of the inline **Transfer** form.
 *
 * @description On submit: validates, posts the transfer out of the account, then closes and
 * resets the form and reloads the account and its ledger. Mapped error codes go to their field
 * or to the form alert (see {@link ERROR_PLACEMENTS}); a `400` shows the server's messages on
 * the form alert, keeping the values; network / 5xx shows the alert with Retry; a
 * session-expired failure only resets `pending` (the login modal is already open).
 */
export default class TransferFormController {
  /**
   * Create the controller.
   *
   * @param {object} options - Controller dependencies.
   * @param {object} options.context - The owner context.
   * @param {object} options.account - The source account.
   * @param {Function} options.update - Merges a patch into the form state.
   * @param {Function} options.reload - Reloads the account and the current ledger page.
   * @param {Function} options.reloadDestinations - Reloads the destination list.
   * @param {typeof BankClient} [options.client] - HTTP client override.
   */
  constructor({
    context, account, update, reload, reloadDestinations, client = BankClient,
  }) {
    this.context = context;
    this.account = account;
    this.update = update;
    this.reload = reload;
    this.reloadDestinations = reloadDestinations;
    this.client = client;
  }

  /**
   * Validate the form and create the transfer (see the class description).
   *
   * @param {object} values - The form values.
   * @param {Date} [now] - The current instant.
   * @returns {Promise<void>} Resolves once handled.
   */
  async submit(values, now = new Date()) {
    const { errors, body } = validateTransfer(values, this.account, now);

    if (!body) {
      this.update({ errors });
      return;
    }

    this.update({ errors: {}, error: null, pending: true });

    try {
      const created = await this.client.createTransfer(this.context, this.account.id, body);

      if (created === undefined) {
        this.update({ pending: false });
        return;
      }

      this.update(initialTransferForm());
      this.reload();
    } catch (error) {
      this.handleError(error, values);
    }
  }

  /**
   * Show a mapped error code on its field or on the form alert, with its side effects.
   *
   * @param {object} classified - The classified error.
   * @param {object} values - The submitted values.
   * @returns {boolean} Whether the code is mapped (and so shown).
   */
  placeError(classified, values) {
    const placement = ERROR_PLACEMENTS.get(classified.code);

    if (!placement) {
      return false;
    }

    const message = placement.message(this.account);

    if (placement.field) {
      this.update({ errors: { [placement.field]: message } });
    } else {
      this.update({ error: { ...classified, message, messages: [message] } });
    }

    if (placement.clearValue) {
      this.update({ values: { ...values, [placement.field]: '' } });
      this.reloadDestinations();
    }

    if (placement.reloadPage) {
      this.reload();
    }

    return true;
  }

  /**
   * Handle a failed request (see the class description).
   *
   * @param {Error} error - The error thrown by the client.
   * @param {object} values - The submitted values.
   * @returns {void} Nothing.
   */
  handleError(error, values) {
    const classified = classifyError(error);

    this.update({ pending: false });

    if (classified.kind === 'sessionExpired' || this.placeError(classified, values)) {
      return;
    }

    const retry = () => this.submit(values);

    this.update({ error: classified.kind === 'transient' ? { ...classified, retry } : classified });
  }
}
