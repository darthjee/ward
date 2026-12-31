import AuthSession from '../auth/AuthSession.js';
import RefreshLock from './RefreshLock.js';

let pending = null;

/**
 * Rotate the stored refresh token, re-reading it around the refresh call, as another tab, a
 * logout or a new login may change it at any time. A token that changed is never overwritten.
 *
 * @param {string} expectedToken - The stored token the caller saw when its request failed.
 * @param {Function} post - Posts a refresh token, resolving with `{ response, data }`.
 * @returns {Promise<boolean>} `true` when the request can be retried, `false` when the session
 *   is expired.
 */
async function rotate(expectedToken, post) {
  const presentedToken = AuthSession.get();

  if (!presentedToken) {
    return false;
  }

  if (presentedToken !== expectedToken) {
    return true;
  }

  const { response, data } = await post(presentedToken);
  const currentToken = AuthSession.get();

  if (currentToken !== presentedToken) {
    return Boolean(currentToken);
  }

  if (!response.ok) {
    return false;
  }

  AuthSession.set(data.refreshToken);

  return true;
}

/**
 * Refresh the session once for every concurrent caller.
 *
 * @description Refresh tokens are single-use, so callers arriving while a refresh is in progress
 * await that same promise, which is released once it settles. The refresh runs under
 * {@link RefreshLock}, so tabs do not refresh at the same time. The session itself is never
 * cleared here.
 * @param {string} expectedToken - The stored token the caller saw when its request failed.
 * @param {Function} post - Posts a refresh token, resolving with `{ response, data }`.
 * @returns {Promise<boolean>} `true` when the request can be retried, `false` when the session
 *   is expired; rejects with the refresh call's error, keeping the session.
 */
export default function refreshSession(expectedToken, post) {
  pending ??= RefreshLock.run(() => rotate(expectedToken, post)).finally(() => {
    pending = null;
  });

  return pending;
}
