# Split auth.controller.refresh-logout.e2e-spec.ts

`backend/src/auth/tests/auth.controller.refresh-logout.e2e-spec.ts` is 335 lines (22 tests).
Lines 1–18 hold `ctx = useTestApp()` (default user darthjee) and `rowOf(refreshToken)`, which
finds the row in `ctx.refreshTokenRepo.rows` via `hashToken`. `rowOf` is used by rotation,
session-wide logout and by-account-status.

- `support/refresh-token-rows.ts` (~20 lines):
  `export function refreshTokenRowOf(rows: RefreshToken[], refreshToken: string): RefreshToken`,
  throwing `'refresh token row not found'` when no row matches. Specs call it directly or through a
  one-line local `rowOf` wrapper.
- `auth.controller.refresh-logout.e2e-spec.ts` keeps refresh token rotation, logout and
  session-wide logout (~130 lines, 6 tests).
- `auth.controller.refresh-status.e2e-spec.ts`: the `status check` block (~85 lines, 7 tests).
  Do not use `auth.controller.user-status.e2e-spec.ts`; that name already exists.
- `auth.controller.refresh-logout.account-status.e2e-spec.ts`: the `by account status` block with
  its local `setStatus`, `status`, `refresh` helpers (~130 lines, 9 tests).

Keep the top-level `describe('AuthController (e2e)')` in every file.

## Files to Change
- `backend/src/auth/tests/support/refresh-token-rows.ts` — new; refresh-token row lookup
- `backend/src/auth/tests/auth.controller.refresh-logout.e2e-spec.ts` — keep rotation/logout blocks
- `backend/src/auth/tests/auth.controller.refresh-status.e2e-spec.ts` — new; status check block
- `backend/src/auth/tests/auth.controller.refresh-logout.account-status.e2e-spec.ts` — new; by account status block
