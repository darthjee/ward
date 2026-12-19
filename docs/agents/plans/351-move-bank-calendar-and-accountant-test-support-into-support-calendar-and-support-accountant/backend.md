# Backend Plan: Move Bank calendar and accountant test support into support/calendar and support/accountant

Main plan: [plan.md](plan.md)

## Overview

A pure relocation inside `backend/tests/bank/`: three `git mv`, the relative paths inside the moved files, and one import line in each of 9 specs.

## Context

Part of Epic #348. The account, account-type, bill and provider-bill helpers already moved (#349, #350); `support/provider-bills/provider-bills-e2e.ts` shows the expected result. The shared harness (`bank-e2e.ts`, `build-bank-test-app.ts`) and the in-memory doubles stay at the `support/` root in this issue.

All paths below are relative to `backend/tests/bank/`.

## Implementation Steps

### Step 1 — Move the helpers and fix their own imports

Check first that no other calendar or accountant helper was added to the `support/` root; if one was, apply the placement rule of the issue. `in-memory-accountant-charges.query.ts` is an in-memory double, so it stays.

Create the two folders and use `git mv` for the three files. Then change only their import lines:

- `'../../../src/…'` becomes `'../../../../src/…'`.
- `'./bank-e2e.js'`, `'./build-bank-test-app.js'` and `'./in-memory-bank-repos.js'` become `'../…'`.
- In `calendar.fixtures.ts`, `'../account.test-support.js'` becomes `'../../account.test-support.js'`.

In `calendar-e2e.ts` and `accountant.fixtures.ts`, ESLint's `import/order` then needs the `'../../../../src/…'` imports before the `'../…'` ones, right after `@nestjs/common`. The order in `calendar.fixtures.ts` does not change.

### Step 2 — Update the importing specs and verify

Add the folder to the import path in the 9 specs listed below. No reordering is expected there. Leave the `jest.mock` / `jest.requireActual` paths as they are: they point to in-memory doubles that do not move.

Then verify:

- `grep -rnE "support/(calendar-e2e|calendar\.fixtures|accountant\.fixtures)" backend/tests` (from the repository root) finds nothing.
- `git diff -M --stat main` shows the three files as renames, and nothing under `backend/src/` or in the Jest, TypeScript or ESLint configuration.
- All the CI checks below pass, with the same suite and test counts and coverage percentages as `main`.

## Files to Change

Moved, with import paths updated:

- `support/calendar-e2e.ts` → `support/calendar/calendar-e2e.ts`
- `support/calendar.fixtures.ts` → `support/calendar/calendar.fixtures.ts`
- `support/accountant.fixtures.ts` → `support/accountant/accountant.fixtures.ts`

Import `'../support/accountant/accountant.fixtures.js'`:

- `accountant/accountant.mark.e2e-spec.ts`
- `accountant/accountant.preview.e2e-spec.ts`
- `accountant/accountant.transactions.e2e-spec.ts`

Import `'../support/calendar/calendar-e2e.js'`:

- `calendar/calendar.overdue.e2e-spec.ts`
- `calendar/calendar.owner-contexts.e2e-spec.ts`
- `calendar/calendar.range.e2e-spec.ts`

Import `'../support/calendar/calendar.fixtures.js'`:

- `calendar/calendar.query.spec.ts`
- `calendar/calendar.service.spec.ts`
- `calendar.occurrences.spec.ts` — at the `bank/` root, so `'./support/calendar/calendar.fixtures.js'`

## CI Checks

- `backend/`: `docker-compose run ward_tests yarn coverage` (CI job: `backend_tests`)
- `backend/`: `docker-compose run --rm ward_tests yarn test:integration` (CI job: `backend_integration`)
- `backend/`: `docker-compose run ward_tests yarn lint` (CI job: `backend_checks`)
- `backend/`: `docker-compose run --rm --no-deps ward_tests yarn build` (CI job: `backend_build`)
- `backend/`: `docker-compose run --rm --no-deps ward_tests yarn typecheck` (CI job: `backend_typecheck`)

## Notes

- Keep the `.js` extension on every relative path (`moduleResolution: NodeNext`).
- No documentation refers to the moved files, so no docs change is needed.
- No endpoint, cache, proxy or security impact, so those reviews do not apply.
- The last sub-issue of the Epic moves the in-memory doubles and changes the `in-memory-bank-repos.js` path again.
