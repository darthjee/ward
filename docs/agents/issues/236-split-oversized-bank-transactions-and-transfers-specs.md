# Issue: Split oversized bank transactions and transfers specs

## Description

Part of epic #232 (reduce oversized backend test files). Responsible agent: **backend**.

Eight bank transaction and transfer specs (five e2e, three unit) are over 300 lines. `backend/eslint.config.mjs` currently turns `max-lines` off for spec files. A later sub-issue of #232 re-enables it as a warning at 300 lines, so these files have to be under the limit first.

## Problem

These files are over the 300-line threshold:

- `backend/src/bank/tests/transactions.e2e-spec.ts` (362 lines)
- `backend/src/bank/tests/transaction-locks.e2e-spec.ts` (330 lines)
- `backend/src/bank/tests/transfers.e2e-spec.ts` (313 lines)
- `backend/src/bank/tests/transfer-locks.e2e-spec.ts` (318 lines)
- `backend/src/bank/tests/transfer-links.e2e-spec.ts` (363 lines)
- `backend/src/bank/tests/transaction.service.write.spec.ts` (488 lines)
- `backend/src/bank/tests/transfer-pair.writer.spec.ts` (484 lines)
- `backend/src/bank/tests/transfer-link.writer.spec.ts` (435 lines)

## Expected Behavior

- Every file above, and every file it is split into, is **≤ 300 lines**.
- The same number of test cases before and after (compare the counts reported by the relevant jest run). Any difference caused by a production-class split is explained in the PR.
- Coverage does not decrease.
- Lint and the full test suites (unit and e2e) pass.
- What is tested does not change: no behavior change and no new test cases beyond what a class split strictly needs.

## Solution

Pick whatever fits best for each file:

- Split a spec into smaller files by behavior under test, using the existing dotted naming (`<subject>.<aspect>.spec.ts` / `.e2e-spec.ts`, e.g. `bills.crud.e2e-spec.ts`).
- Move static data into a `<domain>.fixtures.ts` file (pattern: `backend/src/bank/tests/support/bills.fixtures.ts`).
- Move factories into plain TypeScript builder functions (e.g. `buildAccount(overrides)`), with no new dependency.
- Move repeated test patterns (owner/role matrices, lock checks, 401/403/404 cases, CRUD shapes) into helper functions that register `describe`/`it` blocks. `transaction-locks` and `transfer-locks` are likely candidates for a shared lock-check helper.
- Split the production class only when a spec is large because the class under test does too much. The split must not change any behavior, route or response.

### Conventions

- New helpers go in **new, domain-named files** in `backend/src/bank/tests/support/`, so they do not conflict with the other #232 sub-issues running in parallel. Existing shared support files (`bank-e2e.ts`, `build-bank-test-app.ts`, `build-transaction-writers.ts`, `build-transfer-pair.ts`, `transaction-service-setup.ts`, `in-memory-bank-repos.ts`, `owner-matrix.ts`, …) may be reused, but only edited additively.
- New support files are not specs, so the existing `max-lines: 300` lint rule applies to them too.
- No cross-module test helpers.

## Benefits

- Smaller, focused spec files that are easier to read and maintain.
- Unblocks the #232 sub-issue that re-enables `max-lines` for spec files.
