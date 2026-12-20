import ApiError from '../../../../client/api/ApiError.js';
import { isSessionExpired } from '../../../../client/api/isSessionExpired.js';
import { PERMISSION_DENIED_MESSAGE } from '../../../common/PermissionDenied.jsx';

/**
 * Build the validation messages of a 400.
 *
 * @param {ApiError} error - The error.
 * @returns {Array<string>} `details` when present, otherwise the message alone (`BAD_REQUEST`
 *   carries no `details`).
 */
function validationMessages(error) {
  return Array.isArray(error.details) && error.details.length > 0 ? error.details : [error.message];
}

/**
 * Classify an error raised by a bank request.
 *
 * @description Branches on `status` / `code`, never on the message text:
 * `sessionExpired` (the `ApiClient` could not recover the session, and has already re-opened the
 * login modal — callers must show nothing), `notFound` (404), `forbidden` (403, with the permission message), `conflict` (409, with its
 * `code`), `validation` (400, with its messages; 422, with its message alone) and `transient` (network failure, 5xx, or anything that is not
 * an {@link ApiError}).
 * @param {*} error - The caught error.
 * @returns {{kind: string, code: (string|undefined), message: string, messages: Array<string>}}
 *   The classification.
 */
export function classifyError(error) {
  if (isSessionExpired(error)) {
    return {
      kind: 'sessionExpired', code: error.code, message: error.message, messages: [],
    };
  }

  if (!(error instanceof ApiError) || error.status >= 500) {
    return {
      kind: 'transient', code: undefined, message: 'Something went wrong. Please try again.', messages: [],
    };
  }

  const base = { code: error.code, message: error.message, messages: [error.message] };

  if (error.status === 404) {
    return { ...base, kind: 'notFound' };
  }

  if (error.status === 403) {
    return {
      ...base, kind: 'forbidden', message: PERMISSION_DENIED_MESSAGE, messages: [PERMISSION_DENIED_MESSAGE],
    };
  }

  if (error.status === 409) {
    return { ...base, kind: 'conflict' };
  }

  if (error.status === 400) {
    return { ...base, kind: 'validation', messages: validationMessages(error) };
  }

  if (error.status === 422) {
    return { ...base, kind: 'validation' };
  }

  return { ...base, kind: 'transient' };
}
