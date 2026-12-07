# Issue: Split oversized bank accounts unit specs

## Description

Responsible agent: **backend**.

Reduce each file listed below to **≤ 300 lines**, without changing what is tested. Part of epic #232 (reduce oversized backend test files). `backend/eslint.config.mjs` currently turns `max-lines` off for spec files; a later sub-issue of #232 re-enables it as a warning at 300 lines, so these files must be under the limit first.

## Problem

These bank account unit specs are over the 300-line limit:

| File | Lines | `it(` | `it.each(` |
|---|---|---|---|
| `backend/src/bank/tests/account.service.regular.spec.ts` | 432 | 45 | 3 |
| `backend/src/bank/tests/account.service.scheduled.spec.ts` | 307 | 27 | 2 |
| `backend/src/bank/tests/debt-account.handler.spec.ts` | 324 | 25 | 2 |
| `backend/src/bank/tests/account-dtos.spec.ts` | 308 | 10 | 9 |

## Expected Behavior

### Acceptance criteria

- Every file above (and every file it was split into) is ≤ 300 lines.
- Same number of test cases before and after (compare the counts reported by the relevant jest run); any difference caused by a class split is explained in the PR.
- Coverage does not decrease.
- Lint and the full test suites pass.

### Verification

- Run the unit jest suite for these files before and after: the total test count must be identical (the `it(` / `it.each(` counts above are a starting point; `it.each` expands, so use the jest-reported numbers from the "before" run and put both numbers in the PR).
- The `describe`/`it` titles stay the same, so the cases can be matched one to one.

## Solution

### Techniques

Pick per file whatever fits best:

- Break a spec into smaller files by behavior under test, using the existing dotted naming (`<subject>.<aspect>.spec.ts`, e.g. `account.service.investment.spec.ts`).
- Extract static data into `<domain>.fixtures.ts` (pattern: `backend/src/bank/tests/support/bills.fixtures.ts`).
- Extract factories as plain TypeScript builder functions (e.g. `buildAccount(overrides)`), no new dependency.
- Extract repeated test patterns (owner matrices, lock checks, 404/409 cases) into helper functions that register `describe`/`it` blocks.
- Only when a spec is large because the class under test does too much: split the production class, with no behavior, route or response change.

### Suggested split

A starting point, not a requirement: another split is fine if it meets the acceptance criteria.

- `account.service.regular.spec.ts` (432): move the `update` block (lines ~160–305, ~145 lines) into `account.service.regular.update.spec.ts`; the rest (list, find, create, archive/unarchive, masking, delete) stays.
- `account.service.scheduled.spec.ts` (307): it already holds two top-level `describe`s; split into `account.service.debt.spec.ts` (`AccountService with debt accounts`) and `account.service.provider-expense.spec.ts` (`AccountService with provider-expense accounts`), alongside the existing `account.service.investment.spec.ts`. The old file is removed.
- `debt-account.handler.spec.ts` (324): move the `normaliseRate` block (it tests `account-types/rate.ts`, not the handler) into its own `rate.spec.ts`, and move the `validateUpdate` block (with the `stored()`/`debt()` builders it needs, extracted to `support/debt-account-handler.fixtures.ts`) into `debt-account.handler.update.spec.ts`.
- `account-dtos.spec.ts` (308): keep `CreateAccountDto`, `UpdateAccountDto` and `ListAccountsQueryDto` there, and move the three nested-object blocks (`debt`, `investment`, `provider_expense`) into `account-dtos.nested.spec.ts`, with the shared validation helpers extracted to a support file.

### Conventions

- New helpers go in **new, domain-named files** in `backend/src/bank/tests/support/`, to avoid conflicts with the other #232 sub-issues running in parallel. Existing shared support files (`account-service-setup.ts`, `account.test-support.ts`, `debt-accounts.fixtures.ts`, `in-memory-bank-repos.ts`, …) may be reused, and only edited additively.
- New support files are not specs, so the existing `max-lines: 300` lint rule applies to them too.
- No cross-module test helpers.

## Benefits

- Unblocks re-enabling `max-lines` for spec files (epic #232).
- Smaller specs, each focused on one behavior, are easier to read and change.
