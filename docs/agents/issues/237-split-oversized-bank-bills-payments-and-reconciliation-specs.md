# Issue: Split oversized bank bills, payments and reconciliation specs

## Description
Responsible agent: **backend**.

Part of epic #232 (reduce oversized backend test files). Reduce each bills, bill-payments and reconciliation spec listed below to **≤ 300 lines** without changing what is tested.

Files (current line counts):

- `backend/src/bank/tests/provider-bills.e2e-spec.ts` (477 lines)
- `backend/src/bank/tests/bills.crud.e2e-spec.ts` (326 lines)
- `backend/src/bank/tests/bill-payments.pay.e2e-spec.ts` (308 lines)
- `backend/src/bank/tests/bill-payments.undo.e2e-spec.ts` (303 lines)
- `backend/src/bank/tests/reconciliations.e2e-spec.ts` (423 lines)
- `backend/src/bank/tests/bill-payment.writer.spec.ts` (495 lines)
- `backend/src/bank/tests/reconciliation.service.spec.ts` (400 lines)

Out of scope: the calendar specs (`calendar-units.spec.ts`, `calendar.e2e-spec.ts`), covered by #238.

## Problem
`backend/eslint.config.mjs` currently turns `max-lines` off for spec files. Sub-issue #241 re-enables it as a warning at 300 lines, so these files must be under the limit first.

## Expected Behavior
- Every file listed (and every file it was split into) is ≤ 300 lines.
- Same number of test cases before and after (compare the counts reported by the relevant jest run); any difference caused by a class split is explained in the PR.
- Coverage does not decrease.
- Lint and the full test suites pass.

## Solution
Pick per file whatever fits best:

- Break a spec into smaller files by behavior under test, using the existing dotted naming (`<subject>.<aspect>.spec.ts` / `.e2e-spec.ts`, e.g. `bills.crud.e2e-spec.ts`).
- Extract static data into `<domain>.fixtures.ts` (pattern: `backend/src/bank/tests/support/bills.fixtures.ts`).
- Extract factories as plain TypeScript builder functions (e.g. `buildAccount(overrides)`), no new dependency.
- Extract repeated test patterns (owner/role matrices, lock checks, 401/403/404 cases, CRUD shapes) into helper functions that register `describe`/`it` blocks.
- Only when a spec is large because the class under test does too much: split the production class, with no behavior, route or response change.

Conventions:

- New helpers go in **new, domain-named files** in `backend/src/bank/tests/support/`, to avoid conflicts with the other #232 sub-issues running in parallel. Existing shared support files (`bank-e2e.ts`, `build-bank-test-app.ts`, `in-memory-bank-repos.ts`, `owner-matrix.ts`, `bills.fixtures.ts`, `bill-payments.fixtures.ts`, `reconciliation-e2e.ts`, `build-reconciliation-services.ts`, …) may be reused, and only edited additively.
- New support files are not specs, so the existing `max-lines: 300` lint rule applies to them too.
- No cross-module test helpers.

## Benefits
- Smaller, behavior-focused spec files that are easier to read and maintain.
- Unblocks #241 (re-enabling `max-lines` for spec files).
