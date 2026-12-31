import { fakeResponse } from './fetchSequence.js';

const REFRESH_PATH = '/auth/refresh.json';

/**
 * Build the descriptor of a `401` response.
 *
 * @param {string} message - The error message.
 * @returns {{ok: boolean, status: number, json: object}} The response descriptor.
 */
const unauthorized = (message) => ({
  ok: false,
  status: 401,
  json: { error: { code: 'UNAUTHORIZED', message }, statusCode: 401 },
});

/**
 * Build a stateful fake backend with an expired access token and single-use refresh tokens.
 *
 * @description Mirrors `AuthService#refresh`: the current refresh token is rotated once, and
 * presenting an already rotated one revokes every token (replay detection). `hold(path)` delays
 * the responses of a path until the returned function is called; `post` is the refresh call in
 * the shape `refreshSession` expects. A `401` carries the requested path as its message.
 * @returns {{fetch: Function, post: Function, hold: Function, refreshCalls: number,
 *   validToken: (string|null)}} The fake.
 */
export function fakeBackend() {
  const rotated = new Set();
  const held = new Map();
  const backend = { refreshCalls: 0, validToken: 'old-token' };
  let accessValid = false;

  const refresh = ({ refreshToken }) => {
    backend.refreshCalls += 1;

    if (refreshToken !== backend.validToken) {
      if (rotated.has(refreshToken)) {
        backend.validToken = null;
      }

      return unauthorized(REFRESH_PATH);
    }

    rotated.add(refreshToken);
    backend.validToken = 'new-token';
    accessValid = true;

    return { ok: true, status: 200, json: { refreshToken: backend.validToken } };
  };

  const resource = (path) => (accessValid ? { ok: true, status: 200, json: { path } } : unauthorized(path));

  backend.fetch = async (path, { body }) => {
    const descriptor = path === REFRESH_PATH ? refresh(JSON.parse(body)) : resource(path);

    await held.get(path);

    return fakeResponse(descriptor);
  };

  backend.post = async (refreshToken) => {
    const response = await backend.fetch(REFRESH_PATH, { body: JSON.stringify({ refreshToken }) });

    return { response, data: await response.json() };
  };

  backend.hold = (path) => {
    let release;
    held.set(path, new Promise((resolve) => {
      release = resolve;
    }));
    return release;
  };

  return backend;
}
