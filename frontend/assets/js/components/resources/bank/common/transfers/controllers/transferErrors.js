import { counterpartOf, isLinked } from './transferRow.js';

/**
 * The message of a refused change because the other side is cleared.
 *
 * @description Names the counterpart account.
 * @param {string} name - The counterpart account's name.
 * @returns {string} The message.
 */
function counterpartClearedMessage(name) {
  return `The other side, in ${name}, is cleared — undo its statement first.`;
}

/**
 * The message of a refused change because the other side is archived.
 *
 * @description Names the counterpart account.
 * @param {string} name - The counterpart account's name.
 * @returns {string} The message.
 */
function counterpartArchivedMessage(name) {
  return `The other side, in ${name}, is archived.`;
}

/**
 * The message of a refused delete of a linked bill-payment row.
 *
 * @description Fixed text; the counterpart's name is not used.
 * @returns {string} The message.
 */
function billPaymentMessage() {
  return 'Undo the payment from the bill instead.';
}

/** User-facing message of each pair error code, built from the counterpart account's name. */
export const TRANSFER_MESSAGES = new Map([
  ['TRANSFER_COUNTERPART_CLEARED', counterpartClearedMessage],
  ['ACCOUNT_ARCHIVED', counterpartArchivedMessage],
  ['BILL_PAYMENT_TRANSACTION', billPaymentMessage],
]);

/** Message of a refused sign flip on a linked row. */
export const SIGN_FLIP_MESSAGE = "A transfer's direction cannot be changed.";

const SIGN_FLIP_PATTERN = /\b(sign|direction)\b/i;

/**
 * Whether a 400 is about flipping the amount's sign.
 *
 * @description The backend has no dedicated code for it, so this is a conservative fallback:
 * only a validation error whose code or messages name the sign or the direction matches.
 * @param {{kind: string, code: (string|undefined), messages: Array<string>}} classified - The
 *   classified error.
 * @returns {boolean} True for a sign-flip refusal.
 */
function isSignFlip({ kind, code, messages }) {
  return kind === 'validation'
    && [String(code ?? '').replaceAll('_', ' '), ...(messages ?? [])]
      .some((text) => SIGN_FLIP_PATTERN.test(text));
}

/**
 * The transfer-specific message of an error, if there is one.
 *
 * @param {{kind: string, code: (string|undefined), messages: Array<string>}} classified - The
 *   classified error.
 * @param {object} row - The linked ledger row.
 * @returns {string|null} The message, or `null`.
 */
function transferMessage(classified, row) {
  const build = TRANSFER_MESSAGES.get(classified.code);

  if (build) {
    return build(counterpartOf(row).account_name);
  }

  return isSignFlip(classified) ? SIGN_FLIP_MESSAGE : null;
}

/**
 * Adapt a classified error raised while editing or deleting a ledger row.
 *
 * @description On a linked row, the pair error codes (see {@link TRANSFER_MESSAGES}) and a
 * refused sign flip get a transfer-specific message; everything else, and every error of an
 * unlinked row, is returned unchanged.
 * @param {{kind: string, code: (string|undefined), message: string,
 *   messages: Array<string>}} classified - The result of `classifyError`.
 * @param {object|null} row - The edited or deleted row (`null` on a create).
 * @returns {{kind: string, code: (string|undefined), message: string, messages: Array<string>}}
 *   The classification.
 */
export function transferErrorFor(classified, row) {
  if (!isLinked(row)) {
    return classified;
  }

  const message = transferMessage(classified, row);

  return message ? { ...classified, message, messages: [message] } : classified;
}

/** Message of a refused link because a row is not linkable, keyed by `<reason>:<side>`. */
export const NOT_LINKABLE_MESSAGES = new Map([
  ['already_linked:self', 'This transaction is already linked to a transfer.'],
  ['already_linked:counterpart', 'The chosen transaction is already linked to a transfer.'],
  ['payment_generated:self', 'This transaction is a bill payment; its link is managed by the bill.'],
  ['payment_generated:counterpart', 'The chosen transaction is a bill payment and cannot be linked.'],
]);

/** Fallback message of `TRANSACTION_NOT_LINKABLE` with an unknown reason or side. */
export const NOT_LINKABLE_FALLBACK = 'These transactions cannot be linked.';

/** User-facing message of each link / unlink error code. */
export const LINK_MESSAGES = new Map([
  ['TRANSACTION_NOT_FOUND', 'The chosen transaction no longer exists.'],
  ['TRANSFER_SAME_ACCOUNT', 'Pick a transaction on another account.'],
  ['CURRENCY_MISMATCH', 'Both accounts must use the same currency.'],
  ['TRANSFER_AMOUNT_MISMATCH', "The amounts don't match — one must be the exact opposite of the other."],
  ['TRANSACTION_NOT_LINKED', 'This transaction is no longer linked to a transfer.'],
  ['ACCOUNT_ARCHIVED', 'This account is archived.'],
  ['CONCURRENT_UPDATE', 'These transactions were changed meanwhile — please try again.'],
]);

/**
 * The link-specific message of an error, if there is one.
 *
 * @param {{code: (string|undefined), reason: (string|undefined), side: (string|undefined)}} error
 *   - The raw error fields.
 * @returns {string|null} The message, or `null`.
 */
function linkMessage({ code, reason, side }) {
  if (code === 'TRANSACTION_NOT_LINKABLE') {
    return NOT_LINKABLE_MESSAGES.get(`${reason}:${side}`) ?? NOT_LINKABLE_FALLBACK;
  }

  return LINK_MESSAGES.get(code) ?? null;
}

/**
 * Adapt a classified error raised while linking or unlinking a transfer.
 *
 * @description The link / unlink codes (see {@link LINK_MESSAGES}, and
 * {@link NOT_LINKABLE_MESSAGES} by `reason` × `side`) get a user-facing message; everything
 * else is returned unchanged.
 * @param {{kind: string, code: (string|undefined), message: string,
 *   messages: Array<string>}} classified - The result of `classifyError`.
 * @param {*} error - The caught error (an `ApiError` carries `reason` / `side`).
 * @returns {{kind: string, code: (string|undefined), message: string, messages: Array<string>}}
 *   The classification.
 */
export function linkErrorFor(classified, error) {
  const message = linkMessage({ code: classified.code, reason: error?.reason, side: error?.side });

  return message ? { ...classified, message, messages: [message] } : classified;
}
