## Problem

`ApiClient` does not coordinate token refreshes. When two requests receive a `401` at about the same time, each calls `POST /auth/refresh.json` with the same refresh token (`handleUnauthorized` in `frontend/assets/js/client/api/ApiClient.js`).

Refresh tokens are single-use, so only one call can win:

- the losing request fails as a session expiry: it calls `AuthSession.clear()`, which can erase the token the winner just stored, and opens the login modal;
- if the losing refresh reaches the backend after the rotation is saved, it is treated as a replay and **every** refresh token of the user is revoked (`backend/src/auth/auth.service.ts`, `#findRefreshableToken`), signing the user out of all sessions.

This can happen when a page loads several resources after the access token expires, or with two tabs open.

## Expected behavior

- Concurrent `401`s trigger a single refresh, and all requests are retried and succeed.
- The rotated refresh token stays stored, and the login modal does not open.

## Suggested fix

1. Keep one in-progress refresh promise in `ApiClient`; every `401` awaits it before retrying.
2. If the stored token changed since the request was sent, retry without refreshing again.
3. Across tabs, wrap the refresh in a Web Lock and re-read the token inside it (needs its own spec).

## Reproduction

The spec below fails all 5 examples on the current code. The backend is faked following its rotation rules, so this is not an end-to-end reproduction; the two-tab case is not covered.

Suggested path: `frontend/specs/assets/js/client/api/ApiClient/ApiClientConcurrentRefreshSpec.js`

```js
import ApiClient from '../../../../../../assets/js/client/api/ApiClient.js';
import AuthSession from '../../../../../../assets/js/client/auth/AuthSession.js';
import LoginModalEvents from '../../../../../../assets/js/client/events/LoginModalEvents.js';
import { installFakeWindow, uninstallFakeWindow } from '../../../../../support/fakeWindow.js';
import { fakeResponse } from '../../../../../support/fetchSequence.js';

const UNAUTHORIZED = {
  ok: false,
  status: 401,
  json: { error: { code: 'UNAUTHORIZED', message: 'Unauthorized' }, statusCode: 401 },
};

/**
 * Build a stateful fake backend with an expired access token and single-use refresh tokens.
 *
 * @description Mirrors `AuthService#refresh`: the current refresh token is rotated once, and
 * presenting an already rotated one revokes every token (replay detection).
 * @returns {{fetch: Function, refreshCalls: number, validToken: (string|null)}} The fake.
 */
function fakeBackend() {
  const rotated = new Set();
  const backend = { refreshCalls: 0, validToken: 'old-token' };
  let accessValid = false;

  const refresh = ({ refreshToken }) => {
    backend.refreshCalls += 1;

    if (refreshToken !== backend.validToken) {
      if (rotated.has(refreshToken)) {
        backend.validToken = null;
      }

      return UNAUTHORIZED;
    }

    rotated.add(refreshToken);
    backend.validToken = 'new-token';
    accessValid = true;

    return { ok: true, status: 200, json: { refreshToken: backend.validToken } };
  };

  backend.fetch = (path, { body }) => {
    if (path === '/auth/refresh.json') {
      return Promise.resolve(fakeResponse(refresh(JSON.parse(body))));
    }

    return Promise.resolve(fakeResponse(accessValid ? { ok: true, status: 200, json: { path } } : UNAUTHORIZED));
  };

  return backend;
}

describe('ApiClient with concurrent requests on an expired access token', () => {
  let originalFetch;
  let backend;
  let results;

  beforeEach(async () => {
    originalFetch = globalThis.fetch;
    installFakeWindow({ location: { hash: '' } });
    spyOn(LoginModalEvents, 'open');
    AuthSession.set('old-token');
    backend = fakeBackend();
    globalThis.fetch = backend.fetch;

    results = await Promise.allSettled([
      ApiClient.getJson('/first.json'),
      ApiClient.getJson('/second.json'),
    ]);
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    AuthSession.clear();
    uninstallFakeWindow();
  });

  it('refreshes the session only once', () => {
    expect(backend.refreshCalls).toBe(1);
  });

  it('resolves both requests', () => {
    expect(results.map((result) => result.status)).toEqual(['fulfilled', 'fulfilled']);
  });

  it('keeps the rotated refresh token', () => {
    expect(AuthSession.get()).toBe('new-token');
  });

  it('does not trigger replay detection on the backend', () => {
    expect(backend.validToken).toBe('new-token');
  });

  it('does not open the login modal', () => {
    expect(LoginModalEvents.open).not.toHaveBeenCalled();
  });
});
```

## Scope

In scope (frontend only):

- The three suggested fixes, including the cross-tab Web Lock, in `frontend/assets/js/client/api/ApiClient.js` (or a small helper next to it).
- Specs for them, and the matching update of `docs/agents/architecture/frontend/auth-flow.md`.

Out of scope:

- Any backend change. Single-use rotation and replay detection stay as they are.
- `AuthStatus`, the login modal and the public routes that use `skipAuthRecovery`.

## Edge cases

- The in-progress refresh is released once it settles, whether it succeeded or failed, so a later `401` can refresh again.
- If the shared refresh is rejected by the backend, every waiting request rejects with its own original `401` error, marked `sessionExpired`.
- If the refresh call itself throws (network error), the waiting requests reject with that error and the session is kept, as today.
- If the stored token was removed (logout in the meantime), the session is treated as expired and nothing is refreshed.
- If a refresh fails but the stored token is no longer the one that was presented, do not clear the session; retry the original request with the new token. If no token is stored at all, the session is treated as expired.
- If a refresh succeeds but the stored token is no longer the one that was presented (logout or a new login while it was in flight), the returned token is not stored: the newer token is kept and the request retried, or, with no token stored, the session is treated as expired.
- Each request is still retried at most once.
- Where `navigator.locks` is unavailable, the refresh runs without a lock and keeps the single-tab guarantees.

## Testing

- Add the reproduction spec above.
- Add specs for: a `401` arriving after the token was already rotated, two tabs sharing the stored token (with a fake lock), the fallback without `navigator.locks`, a failed shared refresh, and a logout while the refresh is in flight.
- The existing `ApiClient` specs keep passing.

## Autonomous decisions

- **Scope boundaries:** all three suggested fixes are included, the Web Lock too; "needs its own spec" is read as a test spec of its own (the issue names two open tabs as a trigger and notes that the reproduction does not cover that case).
- **Alternative solutions:** coordinate on the client; no backend grace period for reused refresh tokens (it would weaken replay detection, which the issue does not ask for).
- **Edge cases:** handled as listed under Edge cases (assumption: smallest behavior that keeps the winner's token and leaves other failures as they are today).
- **Backward compatibility:** `ApiClient`'s public methods, options and error shapes are unchanged; browsers without Web Locks still work (assumption: safest fallback).
- **Testing strategy:** Jasmine specs as listed under Testing, with a faked backend and lock (existing frontend convention).
- **Performance & security considerations:** waiting requests share one refresh call; no new attack surface and the token stays where it is stored today.
- **Owning module:** frontend shared API client; no backend module involved and no new module.
- **Data sensitivity & ownership:** not applicable (no new data is read, stored or exposed).
- **Memory footprint:** not applicable (browser-only change with no new dependency).
- **Caching:** not applicable (no new route).
- **Token changed during a refresh:** a successful refresh does not overwrite or restore a token that changed or was removed while it was in flight (assumption: smallest guard that stops a logout from being undone).
- **Token removed after a failed refresh:** there is no new token to retry with, so the session is treated as expired (the Edge cases rule for a logout in the meantime).
- **Refresh timeout:** none is added, even with the lock shared across tabs (assumption: smallest scope; the client has no request timeout today).

## Follow-ups

- `AuthStatus.refresh` may clear a freshly rotated token if `status.json` is answered for the previous token while a refresh is in progress.
- `ApiClient` treats any failed refresh response, including a `5xx` or `429`, as a session expiry.
- A refresh request that never settles would hold the Web Lock and make other tabs wait on it.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_013CvBw2yzGUuhYSh3Rzo9MW
