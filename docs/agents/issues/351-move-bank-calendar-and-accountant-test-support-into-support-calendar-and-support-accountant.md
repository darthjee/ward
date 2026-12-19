# Issue: Move Bank calendar and accountant test support into support/calendar and support/accountant

## Description

Part of Epic #348 (organize the flat `backend/tests/bank/support/` folder). Move 3 files from `backend/tests/bank/support/` into `support/calendar/` and `support/accountant/`. Only file locations and the paths that point to them change.

Not blocked by any other sub-issue of the Epic.

Responsible agent: **backend**.

## Problem

`backend/tests/bank/support/` is still partly flat: the calendar and accountant helpers sit at its root, next to the shared harness and the helpers of other concerns, while the account, account-type, bill and provider-bill helpers already have their own folders (#349, #350).

## Expected Behavior

- `yarn coverage` and `yarn test:integration` pass with the same suite and test counts as `main`, and the coverage percentages are unchanged.
- `yarn lint`, `yarn typecheck` and `yarn build` pass. The exact commands are in the CI table of `docs/agents/contributing.md`.
- The diff contains only renames, path updates and import reordering.

## Solution

### Files to move

To `backend/tests/bank/support/calendar/`:

- `calendar-e2e.ts`
- `calendar.fixtures.ts`

To `backend/tests/bank/support/accountant/`:

- `accountant.fixtures.ts`

If a matching helper was added since, apply the placement rule.

### Placement rule

1. A helper that serves one concern goes to `support/<concern>/`, with the same folder names as `backend/tests/bank/<concern>/`. A helper named after one concern stays with it even when another concern also imports it.
2. The in-memory doubles go to `support/in-memory/`.
3. The shared harness and cross-concern helpers stay at the `support/` root. If a file is ambiguous, leave it there and say so in the PR.

### Rules

- Use `git mv`, so review shows renames. Do not rename, split, merge or edit the content of any file beyond its paths.
- In the moved files, relative paths that leave the folder gain one `../`: `'../../../src/…'` becomes `'../../../../src/…'`, `'../account.test-support.js'` becomes `'../../account.test-support.js'`, and `'./build-bank-test-app.js'` becomes `'../build-bank-test-app.js'`. The same goes for `'./bank-e2e.js'` and `'./in-memory-bank-repos.js'`, which `calendar-e2e.ts` and `accountant.fixtures.ts` import (the in-memory path changes again in the last sub-issue of the Epic, which moves that file). Paths between files in the same folder keep `./`.
- In the files that import them, add the folder: `'../support/calendar-e2e.js'` becomes `'../support/calendar/calendar-e2e.js'`. `calendar.occurrences.spec.ts` sits at the `backend/tests/bank/` root, so there `'./support/calendar.fixtures.js'` becomes `'./support/calendar/calendar.fixtures.js'`.
- Keep the `.js` extension on every relative path (`moduleResolution: NodeNext`).
- ESLint's alphabetized `import/order` may require reordering import lines.
- Do not change `backend/src/` or the Jest, TypeScript or ESLint configuration.

### Notes

- `calendar.fixtures.ts` goes to `calendar/` although a spec at the `backend/tests/bank/` root also imports it.

### Files that import them

9 files under `backend/tests/`, confirmed against `main` at `bd01fe8` (after #349 and #350):

- `bank/accountant/accountant.mark.e2e-spec.ts`
- `bank/accountant/accountant.preview.e2e-spec.ts`
- `bank/accountant/accountant.transactions.e2e-spec.ts`
- `bank/calendar.occurrences.spec.ts`
- `bank/calendar/calendar.overdue.e2e-spec.ts`
- `bank/calendar/calendar.owner-contexts.e2e-spec.ts`
- `bank/calendar/calendar.query.spec.ts`
- `bank/calendar/calendar.range.e2e-spec.ts`
- `bank/calendar/calendar.service.spec.ts`

## Benefits

- The helpers of the calendar and accountant concerns are found in one place, under the same folder names as the specs and sources.
