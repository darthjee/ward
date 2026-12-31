import {
  emptyAccountFields,
  fieldsFromAccount,
  validateAccountFields,
} from '../../../common/form/controllers/accountFormFields.js';
import { changedNestedFields, integerIn, text } from '../../../common/form/controllers/nestedFields.js';
import {
  emptyScheduleFields,
  scheduleFieldsFromAccount,
  validateScheduleFields,
} from '../../../common/form/controllers/scheduleFields.js';

/** Error shown on the missing day when only one of closing day / due day is set. */
export const CYCLE_PAIR_ERROR = 'Set both the closing day and the due day, or neither';

/** Error shown on a day outside the 1-31 range. */
export const CYCLE_DAY_ERROR = 'Enter a day between 1 and 31';

/**
 * Build the empty credit-card create form: the common fields (opening balance `0`, never
 * shown), empty cycle days and the schedule fields (shown in the Calendar).
 *
 * @param {string} [currency] - The default currency (`''` when unknown).
 * @param {string} [today] - Local today, `YYYY-MM-DD`.
 * @returns {object} The form fields.
 */
export function emptyCreditCardFields(currency = '', today) {
  return {
    ...emptyAccountFields(currency, today),
    closing_day: '',
    due_day: '',
    ...emptyScheduleFields(),
  };
}

/**
 * Build the edit form from a loaded card: the common fields, the cycle days as text (empty when
 * unset) and the schedule fields (`paying_account.id` as the selected paying account).
 *
 * @param {object} account - The credit-card account response.
 * @returns {object} The form fields.
 */
export function creditCardFieldsFromAccount(account) {
  return {
    ...fieldsFromAccount(account),
    closing_day: text(account.credit_card?.closing_day),
    due_day: text(account.credit_card?.due_day),
    ...scheduleFieldsFromAccount(account.credit_card),
  };
}

/**
 * Validate one cycle day: 1-31, and required when the other day is set.
 *
 * @param {*} raw - The day's raw value.
 * @param {*} other - The other day's raw value.
 * @returns {{error: (string|null), value: (number|null)}} The error, or the day (`null` when
 *   empty).
 */
function cycleDay(raw, other) {
  if (!text(raw) && text(other)) {
    return { error: CYCLE_PAIR_ERROR, value: null };
  }

  return integerIn(raw, [1, 31], CYCLE_DAY_ERROR);
}

/**
 * Validate the card form and build the body: the common account body (opening balance always
 * `0`) plus the nested `credit_card` object, every key present.
 *
 * @description With `nameOnly` (an archived card) the body carries only `name`. Closing day and
 * due day are set together or not at all (both blank send `null`); days are never clamped.
 * @param {object} fields - The form fields.
 * @param {{nameOnly: boolean, now: Date}} [options] - Validation options.
 * @returns {{errors: object, body: (object|null)}} The field errors and, when valid, the body.
 */
export function validateCreditCardFields(fields, { nameOnly = false, now = new Date() } = {}) {
  const common = validateAccountFields({ ...fields, opening_balance: '0' }, { nameOnly, now });

  if (nameOnly) {
    return common;
  }

  const closing = cycleDay(fields.closing_day, fields.due_day);
  const due = cycleDay(fields.due_day, fields.closing_day);
  const schedule = validateScheduleFields(fields);
  const entries = [['closing_day', closing.error], ['due_day', due.error], ...schedule.errors];
  const errors = { ...common.errors, ...Object.fromEntries(entries.filter(([, error]) => error)) };

  if (Object.keys(errors).length) {
    return { errors, body: null };
  }

  return {
    errors,
    body: {
      ...common.body,
      credit_card: { closing_day: closing.value, due_day: due.value, ...schedule.values },
    },
  };
}

/**
 * Keep only what changed against the loaded card: the changed common fields and, inside
 * `credit_card`, the changed keys (`null` clears).
 *
 * @param {object} body - The validated body.
 * @param {object} original - The body built from the loaded card.
 * @returns {object} The PATCH body (without `credit_card` when no card field changed).
 */
export function changedCreditCardFields(body, original) {
  return changedNestedFields(body, original, 'credit_card');
}
