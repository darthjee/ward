/**
 * Error raised when an API request fails, carrying the response's HTTP status and the
 * backend's standard error body fields (`error.message`, `error.code`, `error.details`, and the
 * optional `error.reason` / `error.side` carried by e.g. `TRANSACTION_NOT_LINKABLE`).
 */
export default class ApiError extends Error {
  /**
   * Create an API error.
   *
   * @param {number} status - HTTP status code of the failed response.
   * @param {string} message - Human-readable error message returned by the backend (or a
   *   generic fallback when the response carried none).
   * @param {string} [code] - Machine-readable error code (e.g. `USERNAME_TAKEN`,
   *   `VALIDATION_FAILED`); `undefined` when the response carried none.
   * @param {string[]} [details] - Full list of validation messages; only present on
   *   validation failures, `undefined` otherwise.
   * @param {{reason?: string, side?: string}} [extras] - Optional extra error fields: `reason`
   *   (e.g. `already_linked`) and `side` (`self` | `counterpart`); each `undefined` when absent.
   * @description Also carries a `sessionExpired` flag (default `false`), set by the
   *   `ApiClient` when the error is the result of a failed session recovery.
   */
  constructor(status, message, code, details, { reason, side } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
    this.reason = reason;
    this.side = side;
    this.sessionExpired = false;
  }
}
