# Issue: Move Bank in-memory test doubles into support/in-memory

## Description

Part of Epic #348 (organize the flat `backend/tests/bank/support/` folder). Move the 10 in-memory test-double files from `backend/tests/bank/support/` into `backend/tests/bank/support/in-memory/`. Only file locations and the paths that point to them change.

**Blocked by all the other sub-issues of #348**, because it edits import lines in files that each of them also touches. Do it last. #349, #350, #351 and #352 are done; #353 and #354 must be merged first.

Responsible agent: **backend**.

## Problem

The in-memory doubles still sit at the root of `backend/tests/bank/support/`, mixed with the shared harness and cross-concern helpers, while the concern-specific helpers are moving into their own sub-folders.

## Expected Behavior

- The 10 files listed below live in `backend/tests/bank/support/in-memory/`, and no `in-memory-*` file is left at the `support/` root.
- `yarn coverage` and `yarn test:integration` pass with the same suite and test counts as `main`, and the coverage percentages are unchanged.
- `yarn lint`, `yarn typecheck` and `yarn build` pass. The exact commands are in the CI table of `docs/agents/contributing.md`.
- The diff contains only renames, path updates and import reordering.

## Solution

### Files to move

To `backend/tests/bank/support/in-memory/`:

- `in-memory-accountant-charges.query.ts`
- `in-memory-bank-repos.ts`
- `in-memory-ledger.query.ts`
- `in-memory-payment-generated.query.ts`
- `in-memory-provider-bills-summary.query.ts`
- `in-memory-reconciliation-repos.spec.ts`
- `in-memory-reconciliation-repos.ts`
- `in-memory-reconciliation.query.ts`
- `in-memory-transfer-counterpart.query.ts`
- `in-memory-where.ts`

If a matching helper was added since, apply the placement rule.

### Placement rule

1. A helper that serves one concern goes to `support/<concern>/`, with the same folder names as `backend/tests/bank/<concern>/`. A helper named after one concern stays with it even when another concern also imports it.
2. The in-memory doubles go to `support/in-memory/`.
3. The shared harness and cross-concern helpers stay at the `support/` root. If a file is ambiguous, leave it there and say so in the PR.

### Rules

- Use `git mv`, so review shows renames. Do not rename, split, merge or edit the content of any file beyond its paths.
- In the moved files, relative paths that leave the folder gain one `../`: `'../../../src/…'` becomes `'../../../../src/…'` and `'../account.test-support.js'` becomes `'../../account.test-support.js'`. Paths between files in the same folder keep `./`.
- In the files that import them, add the folder at whatever depth the path has:
  - `'./support/in-memory-X.js'` becomes `'./support/in-memory/in-memory-X.js'` (specs at the `tests/bank/` root);
  - `'../support/in-memory-X.js'` becomes `'../support/in-memory/in-memory-X.js'`;
  - `'../../support/in-memory-X.js'` becomes `'../../support/in-memory/in-memory-X.js'` (specs in per-source-file folders);
  - `'./in-memory-X.js'` becomes `'./in-memory/in-memory-X.js'` (helpers at the `support/` root);
  - `'../in-memory-X.js'` becomes `'../in-memory/in-memory-X.js'` (helpers in `support/<concern>/`).
- Keep the `.js` extension on every relative path (`moduleResolution: NodeNext`).
- ESLint's alphabetized `import/order` may require reordering import lines.
- Do not change `backend/src/` or the Jest, TypeScript or ESLint configuration.

### Notes

- 273 `jest.requireActual(...)` calls use a path to six of these doubles. They are plain strings: typecheck does not catch a wrong one, only running the specs does. Update them together with the imports.
- `in-memory-transfer-counterpart.query.ts` itself calls `jest.requireActual('../../../src/bank/transfers/transfer-counterpart.query.js')`. That string also gains one `../`, and typecheck does not catch it either.
- `in-memory-reconciliation-repos.spec.ts` tests a double and moves with it. Jest's `testMatch` (`tests/**/*.{spec,e2e-spec}.ts`) still collects it in the new folder; the unchanged suite count confirms it.
- This is the widest change of the Epic, but every edit is a path. 102 files under `backend/tests/bank/` import these doubles (checked after #352 was merged). Count them again before starting, since #353 and #354 change where some of them live.
- Search for importers in `backend/tests/bank/` only. `backend/tests/auth/` has its own, unrelated `in-memory-*` helpers (`in-memory-repo`, `in-memory-organization-repos`, `in-memory-session-lookup`), which stay where they are. No Bank file imports them.
- No file outside `backend/tests/` mentions these paths, so no documentation needs to change.
