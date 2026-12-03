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

/** User-facing message of each pair error code, built from the counterpart account's name. */
export const TRANSFER_MESSAGES = new Map([
  ['TRANSFER_COUNTERPART_CLEARED', counterpartClearedMessage],
  ['ACCOUNT_ARCHIVED', counterpartArchivedMessage],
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
