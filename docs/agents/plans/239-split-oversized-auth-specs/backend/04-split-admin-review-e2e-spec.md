# Split admin.controller.review.e2e-spec.ts

`backend/src/auth/tests/admin.controller.review.e2e-spec.ts` is 336 lines (20 static + `it.each`
= 31 runtime tests). Lines 1–48 hold `ctx = useTestApp({ adminGuard: true, registerDefaultUser: false })`,
`adminCookie`/`adminId`, helpers `userRow`, `userId`, `post`, `seedUser`, and a `beforeEach` that
registers `obi-wan` as admin and seeds `darth-pending` (pending), `darth-denied` (denied),
`luke-pending` (pending). Constants `GATE_401` (deny only) and `NOT_PENDING` (approve only) are
module-level.

- `support/admin-review-e2e.ts` (~90 lines): `export function useAdminReviewApp(): AdminReviewContext`,
  called synchronously inside `describe`. It calls `useTestApp(...)` with the same options and
  registers the seeding `beforeEach`. `AdminReviewContext` exposes getters `app`, `userRepo`,
  `refreshTokenRepo`, `adminCookie`, `adminId`, plus `userRow(username)`, `userId(username)`,
  `post(path, body?, cookie?)` and `seedUser(username, email, status)`.
- `admin.controller.review.e2e-spec.ts` keeps search, edit and access control (~105 lines, 12 runtime tests).
- `admin.controller.review.approve.e2e-spec.ts`: approve block with `NOT_PENDING` local (~85 lines, 7 tests).
- `admin.controller.review.deny.e2e-spec.ts`: deny block with `GATE_401`, its `leia` seed and its
  local helpers (`deny`, `getProtected`, `tokenRowsOf`, `loginTwiceAndLogoutOnce`,
  `expectRevokedForDeny`) (~145 lines, 11 tests).

Because `post` defaults its cookie to `adminCookie`, implement the default inside the context
(read the current value at call time), not as a captured value.

## Files to Change
- `backend/src/auth/tests/support/admin-review-e2e.ts` — new; shared app + seeding + helpers
- `backend/src/auth/tests/admin.controller.review.e2e-spec.ts` — keep search/edit/access control
- `backend/src/auth/tests/admin.controller.review.approve.e2e-spec.ts` — new; approve block
- `backend/src/auth/tests/admin.controller.review.deny.e2e-spec.ts` — new; deny block
