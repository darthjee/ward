import { parseAmount } from '../../../common/amounts.js';

const INTEGER = /^[0-9]+$/;

const MAX_LENGTHS = new Map([['description', 255], ['notes', 2000]]);

/**
 * Build the empty fields of the new form.
 *
 * @returns {object} The fields, monthly by default.
 */
export function emptyScheduleFields() {
  return {
    source_account_id: '',
    destination_account_id: '',
    amount: '',
    frequency: 'monthly',
    due_day: '',
    due_month: '',
    starts_on: '',
    ends_on: '',
    description: '',
    notes: '',
  };
}

/** The schedule's top-level fields shown as text inputs. */
const TEXT_FIELDS = [
  'amount', 'frequency', 'due_day', 'due_month', 'starts_on', 'ends_on', 'description', 'notes',
];

/**
 * Build the fields of the edit form.
 *
 * @param {object} schedule - The API schedule.
 * @returns {object} The fields, as input values.
 */
export function fieldsFromSchedule(schedule) {
  const values = new Map(Object.entries(schedule));

  return {
    source_account_id: String(schedule.source_account?.id ?? ''),
    destination_account_id: String(schedule.destination_account?.id ?? ''),
    ...Object.fromEntries(TEXT_FIELDS.map((name) => [name, String(values.get(name) ?? '')])),
  };
}

/**
 * Normalize a decimal text so equal values compare equal (`150` and `150.00`).
 *
 * @param {string} amount - The decimal text.
 * @returns {string} The canonical text.
 */
function canonicalAmount(amount) {
  const [integer, fraction = ''] = String(amount).trim().replace(',', '.').split('.');
  const digits = fraction.replace(/0+$/, '');
  const whole = integer.replace(/^0+(?=[0-9])/, '');

  return digits ? `${whole}.${digits}` : whole;
}

/**
 * Tell whether either account select differs from the schedule.
 *
 * @param {object} fields - The form fields.
 * @param {object} original - The fields of the loaded schedule.
 * @returns {boolean} `true` when an account changed.
 */
function accountsChanged(fields, original) {
  return fields.source_account_id !== original.source_account_id
    || fields.destination_account_id !== original.destination_account_id;
}

/**
 * Tell whether an edit must send the amount.
 *
 * @param {object} fields - The form fields.
 * @param {object} schedule - The loaded schedule.
 * @param {string|null} currency - The chosen source's currency.
 * @returns {boolean} `true` when the value changed, the schedule is blocked by a currency
 *   mismatch, or the accounts changed into another currency.
 */
function sendsAmount(fields, schedule, currency) {
  const original = fieldsFromSchedule(schedule);

  return schedule.blocked_reason === 'currency_mismatch'
    || (accountsChanged(fields, original) && currency !== schedule.currency)
    || canonicalAmount(fields.amount) !== canonicalAmount(original.amount);
}

/**
 * Validate a whole number within a range.
 *
 * @param {string} value - The input.
 * @param {number} max - The largest value (the smallest is 1).
 * @returns {string|null} An error message, or `null`.
 */
function rangeError(value, max) {
  const number = Number(value);

  return INTEGER.test(value) && number >= 1 && number <= max ? null : `Enter a number from 1 to ${max}.`;
}

/**
 * Validate the account selects (required on create, and on edit once either changes).
 *
 * @param {object} fields - The form fields.
 * @param {object|null} schedule - The edited schedule, or `null`.
 * @returns {Array<Array<string>>} `[field, message]` errors.
 */
function accountErrors(fields, schedule) {
  if (schedule && !accountsChanged(fields, fieldsFromSchedule(schedule))) {
    return [];
  }

  return ['source_account_id', 'destination_account_id']
    .filter((name) => !new Map(Object.entries(fields)).get(name))
    .map((name) => [name, 'Choose an account.']);
}

/**
 * Validate the recurrence fields.
 *
 * @param {object} fields - The form fields.
 * @param {object|null} schedule - The edited schedule, or `null`.
 * @returns {Array<Array<string|null>>} `[field, message|null]` pairs.
 */
function recurrenceErrors(fields, schedule) {
  const startsOn = fields.starts_on || schedule?.starts_on;
  const endsEarly = fields.ends_on && startsOn && fields.ends_on < startsOn;

  return [
    ['due_day', rangeError(fields.due_day, 31)],
    ['due_month', fields.frequency === 'yearly' ? rangeError(fields.due_month, 12) : null],
    ['ends_on', endsEarly ? 'The end date must not be before the start date.' : null],
  ];
}

/**
 * Validate the text lengths, in code points.
 *
 * @param {object} fields - The form fields.
 * @returns {Array<Array<string|null>>} `[field, message|null]` pairs.
 */
function lengthErrors(fields) {
  const values = new Map(Object.entries(fields));

  return [...MAX_LENGTHS].map(([name, max]) => (
    [name, [...values.get(name).trim()].length > max ? `Use at most ${max} characters.` : null]
  ));
}

/**
 * Parse the amount, only when it will be sent.
 *
 * @param {object} fields - The form fields.
 * @param {object|null} schedule - The edited schedule, or `null`.
 * @param {string|null} currency - The chosen source's currency.
 * @returns {{value: (string|undefined), error: (string|undefined)}} The value to send
 *   (`undefined` when not sent), or an error.
 */
function parsedAmount(fields, schedule, currency) {
  if (schedule && !sendsAmount(fields, schedule, currency)) {
    return {};
  }

  return parseAmount(fields.amount, { currency });
}

/**
 * Build the create body, omitting blank optional fields.
 *
 * @param {object} fields - The valid form fields.
 * @param {string} amount - The parsed amount.
 * @returns {object} The body.
 */
function createBody(fields, amount) {
  const optional = [
    ['starts_on', fields.starts_on],
    ['ends_on', fields.ends_on],
    ['description', fields.description.trim()],
    ['notes', fields.notes.trim()],
  ].filter(([, value]) => value);

  return {
    source_account_id: Number(fields.source_account_id),
    destination_account_id: Number(fields.destination_account_id),
    amount,
    frequency: fields.frequency,
    due_day: Number(fields.due_day),
    ...(fields.frequency === 'yearly' ? { due_month: Number(fields.due_month) } : {}),
    ...Object.fromEntries(optional),
  };
}

/**
 * Build the edit body: only the changed fields. Blanked texts and end date send `null`; a blank
 * start date and untouched accounts are omitted.
 *
 * @param {object} fields - The valid form fields.
 * @param {object} schedule - The loaded schedule.
 * @param {string|undefined} amount - The parsed amount, when it must be sent.
 * @returns {object} The body (possibly empty).
 */
function changedFields(fields, schedule, amount) {
  const original = fieldsFromSchedule(schedule);
  const text = (value) => value.trim() || null;
  const candidates = [
    ['source_account_id', fields.source_account_id !== original.source_account_id, Number(fields.source_account_id)],
    ['destination_account_id', fields.destination_account_id !== original.destination_account_id,
      Number(fields.destination_account_id)],
    ['amount', amount !== undefined, amount],
    ['description', fields.description.trim() !== original.description, text(fields.description)],
    ['notes', fields.notes.trim() !== original.notes, text(fields.notes)],
    ['due_day', Number(fields.due_day) !== schedule.due_day, Number(fields.due_day)],
    ['due_month', fields.frequency === 'yearly' && Number(fields.due_month) !== schedule.due_month,
      Number(fields.due_month)],
    ['starts_on', Boolean(fields.starts_on) && fields.starts_on !== original.starts_on, fields.starts_on],
    ['ends_on', fields.ends_on !== original.ends_on, fields.ends_on || null],
  ];

  return Object.fromEntries(candidates.filter(([, changed]) => changed).map(([name, , value]) => [name, value]));
}

/**
 * Validate the form and build the request body.
 *
 * @param {object} fields - The form fields.
 * @param {{schedule: (object|null), currency: (string|null)}} options - The edited schedule
 *   (`null` on create) and the chosen source's currency.
 * @returns {{errors: object, body: (object|null)}} The per-field errors, and the body when valid.
 */
export function buildScheduleBody(fields, { schedule = null, currency = null } = {}) {
  const amount = parsedAmount(fields, schedule, currency);
  const errors = Object.fromEntries([
    ...accountErrors(fields, schedule),
    ['amount', amount.error],
    ...recurrenceErrors(fields, schedule),
    ...lengthErrors(fields),
  ].filter(([, message]) => message));

  if (Object.keys(errors).length > 0) {
    return { errors, body: null };
  }

  const body = schedule ? changedFields(fields, schedule, amount.value) : createBody(fields, amount.value);

  return { errors, body };
}
