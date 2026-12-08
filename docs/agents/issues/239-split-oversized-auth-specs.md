# Issue: Split oversized auth specs

## Description
Responsible agent: **backend**.

Part of epic #232 (reduce oversized backend test files). Reduce each of the auth module spec files listed below to **≤ 300 lines**, without changing what is tested.

Files (current sizes):

- `backend/src/auth/tests/admin.service.spec.ts` (493 lines)
- `backend/src/auth/tests/account.service.spec.ts` (381 lines)
- `backend/src/auth/tests/password-reset.service.spec.ts` (342 lines)
- `backend/src/auth/tests/admin.controller.review.e2e-spec.ts` (336 lines)
- `backend/src/auth/tests/auth.controller.refresh-logout.e2e-spec.ts` (335 lines)

## Problem
`backend/eslint.config.mjs` currently turns `max-lines` off for spec files. A later sub-issue of #232 re-enables it as a warning at 300 lines, so these five auth specs must be brought under the limit first.

## Expected Behavior
- Every file listed above (and every file it is split into) is ≤ 300 lines.
- Same number of test cases before and after (compare the counts reported by the relevant jest run); any difference caused by a class split is explained in the PR.
- Coverage does not decrease.
- Lint and the full backend test suites pass.

## Solution
Pick per file whatever technique fits best:

- Break a spec into smaller files by behavior under test, using the existing dotted naming (`<subject>.<aspect>.spec.ts` / `.e2e-spec.ts`, e.g. `admin.service.review.spec.ts`).
- Extract static data into `<domain>.fixtures.ts` (pattern: `backend/src/bank/tests/support/bills.fixtures.ts`).
- Extract factories as plain TypeScript builder functions (e.g. `buildAccount(overrides)`), with no new dependency.
- Extract repeated test patterns (role matrices, 401/403/404 cases, CRUD shapes) into helper functions that register `describe`/`it` blocks.
- Only when a spec is large because the class under test does too much: split the production class, with no behavior, route or response change.

Conventions:

- New helpers go in **new, domain-named files** in `backend/src/auth/tests/support/`, to avoid conflicts with the other #232 sub-issues running in parallel. Existing shared support files (`auth-requests.ts`, `auth-service-setup.ts`, `build-auth-test-app.ts`, `in-memory-repo.ts`, …) may be reused, and only edited additively.
- New support files are not specs, so the existing `max-lines: 300` lint rule applies to them too.
- No cross-module test helpers.

## Benefits
- Smaller, behavior-focused auth specs that are easier to read and maintain.
- Unblocks re-enabling `max-lines` for spec files under epic #232.
