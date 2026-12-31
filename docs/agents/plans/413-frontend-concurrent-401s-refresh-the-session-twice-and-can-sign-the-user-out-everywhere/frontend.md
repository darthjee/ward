# Frontend Plan: Frontend: concurrent 401s refresh the session twice and can sign the user out everywhere

Issue: [413-frontend-concurrent-401s-refresh-the-session-twice-and-can-sign-the-user-out-everywhere.md](../issues/413-frontend-concurrent-401s-refresh-the-session-twice-and-can-sign-the-user-out-everywhere.md)

## Overview
See the issue: its "Expected behavior", "Edge cases" and "Testing" sections are binding.

## Context
`ApiClient.handleUnauthorized` refreshes on every 401. Refresh tokens are single-use, so a
second refresh fails or triggers replay detection. `AuthSession` reads localStorage on every
`get()`, so writes from other tabs are visible.

## Implementation Steps

### Step 1 — Lock and shared refresh
- New `client/api/RefreshLock.js`: `run(task)` uses `navigator.locks.request(name, task)` when
  available (guard both `navigator` and `locks`), else `task()`.
- New `client/api/refreshSession.js`: one in-progress promise, released once it settles. Inside
  the lock it re-reads the token (empty: expired; changed: retry), posts the refresh, then
  re-reads again (changed: never store, retry if a token exists, else expired; unchanged: a
  failed response means expired, success stores and retries). Network errors reject every waiter
  and keep the session.
- `ApiClient`: capture the token sent with each request; on 401, an empty stored token means
  expired, a different one means retry without refreshing, else await the shared refresh. Each
  waiter keeps its own original 401 error and is retried at most once. Public API unchanged.

### Step 2 — Specs
- `specs/assets/js/client/api/ApiClient/ApiClientConcurrentRefreshSpec.js`: the file is already
  present (untracked) with the reproduction; commit it and add: late 401, two tabs with a fake
  lock, failed shared refresh, logout in flight.
- `RefreshLockSpec.js` (lock and fallback) and `refreshSessionSpec.js` (release, failures, token
  changes). Stub `navigator` with `Object.defineProperty` and restore it.

## Files to Change
- `frontend/assets/js/client/api/ApiClient.js` — use the shared refresh
- `frontend/assets/js/client/api/RefreshLock.js` — new
- `frontend/assets/js/client/api/refreshSession.js` — new
- `frontend/specs/assets/js/client/api/**` — specs above

## CI Checks
- `frontend`: `docker-compose run --rm ward_fe yarn coverage`
- `frontend`: `docker-compose run --rm ward_fe yarn lint`

## Notes
- ESLint: complexity 10, max-lines 300 (ApiClient.js is at 262), full JSDoc on exports.
