# Issue: Split oversized bank accounts e2e specs

## Description

Responsible agent: **backend**.

Sub-issue of epic #232 (reduce oversized backend test files). Bring the six oversized bank-account e2e specs below down to **≤ 300 lines** each, without changing what they test.

## Problem

`backend/eslint.config.mjs` turns `max-lines` off for spec files, so these specs grew unchecked. A later sub-issue of #232 re-enables the rule as a warning at 300 lines, so these files have to be under the limit first:

- `backend/src/bank/tests/provider-expense-accounts.e2e-spec.ts` (548 lines)
- `backend/src/bank/tests/accountant.e2e-spec.ts` (489 lines)
- `backend/src/bank/tests/investment-accounts.e2e-spec.ts` (465 lines)
- `backend/src/bank/tests/accounts.e2e-spec.ts` (451 lines)
- `backend/src/bank/tests/debt-accounts.e2e-spec.ts` (438 lines)
- `backend/src/bank/tests/org-roles.e2e-spec.ts` (381 lines)

## Expected Behavior

- Every file above, and every file it is split into, is ≤ 300 lines.
- The jest e2e run reports the same number of test cases before and after. If a production-class split changes the count, the PR explains why.
- Test titles may change when a shared helper generates them (e.g. from a type label, as `describeUniform404` does). Only the count has to match.
- All six files ship in a single PR.
- Coverage does not decrease.
- Lint and the full test suites pass, including `max-lines: 300` on the new support files.

## Solution

### Techniques (pick per file)

- Split a spec into smaller files by the behavior under test, using the existing dotted naming (`<subject>.<aspect>.e2e-spec.ts`, e.g. `bills.crud.e2e-spec.ts`).
- Move static data into `<domain>.fixtures.ts` (pattern: `backend/src/bank/tests/support/bills.fixtures.ts`).
- Write factories as plain TypeScript builder functions (e.g. `buildAccount(overrides)`), with no new dependency.
- Turn repeated test patterns (owner/role matrices, lock checks, 401/403/404 cases, CRUD shapes) into helper functions that register `describe`/`it` blocks.
- Split the production class only when a spec is large because that class does too much. The split must not change any behavior, route or response.

### Conventions

- Put new helpers in **new, domain-named files** in `backend/src/bank/tests/support/`, so they don't conflict with the other #232 sub-issues running in parallel. Existing shared support files (`bank-e2e.ts`, `build-bank-test-app.ts`, `in-memory-bank-repos.ts`, `owner-matrix.ts`, `account-type-e2e.ts`, …) can be reused but only edited additively.
- New support files are not specs, so the `max-lines: 300` lint rule applies to them too.
- No cross-module test helpers.

### Per-file starting points (non-binding)

- **provider-expense / investment / debt**: these three specs follow the same layout (create, responses, validation, PATCH type change, archived account accepts only a rename, delete with and without transactions, name uniqueness across types, list with no N+1). `support/account-type-e2e.ts` already shares the uniform-404, caching and logging scenarios. The remaining shared sections can follow the same pattern in a **new** support file. `account-type-e2e.ts` is already 196 lines, so it shouldn't absorb them.
- **provider-expense-accounts**: the `bills_summary` block (about 110 lines) can become its own `provider-expense-accounts.bills-summary.e2e-spec.ts`.
- **accountant**: split by route group, i.e. preview, mark sent / unsent, and the transactions side effects.
- **accounts**: split along its existing describes, i.e. owner context / uniform 404, create + name uniqueness, list / detail / masking, update / archive / delete, caching.
- **org-roles**: the route/role table set up at the top of the file (about 200 lines) can move to an `org-roles` fixtures/setup file in `tests/support/`.

## Benefits

- Smaller specs that are easier to review and navigate.
- The repeated account-type scenarios live in one place.
- Unblocks the #232 sub-issue that re-enables `max-lines` for specs.
