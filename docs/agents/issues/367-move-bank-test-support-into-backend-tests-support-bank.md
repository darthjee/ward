## Description

Part of Epic #363, which gathers all backend test support code in `backend/tests/support/<module>/`. This issue moves the Bank files and closes the convention change. Only file locations, file names and the paths that point to them change.

**Blocked by the Database sub-issue**, which edits 13 Bank integration specs, **and by the Auth sub-issue**, because this one removes the transition note from the convention. Do it last.

Responsible agent: **backend**.

## Problem

Bank support code lives in two places: 49 files in `tests/bank/support/`, already grouped by concern (#348), and 2 `*.test-support.ts` files at the root of `tests/bank/`.

## Expected Behavior

- The files listed below live at their new paths, and no file or import uses the old ones.
- `yarn coverage` and `yarn test:integration` pass with the same suite and test counts as `main`, and the coverage percentages are unchanged.
- `yarn lint`, `yarn typecheck` and `yarn build` pass. The exact commands are in the CI table of `docs/agents/contributing.md`.
- The diff contains only renames, path updates, import reordering and the documentation listed below.
- No `support/` folder and no `*test-support.ts` file remains under any `backend/tests/<module>/`.

## Solution

### Files to move

- Everything in `tests/bank/support/` moves to `tests/support/bank/`. The sub-folders (`accounts/`, `bills/`, `in-memory/`, …) and all file names are kept, and so are the five files at its root.
- `tests/bank/account.test-support.ts` becomes `tests/support/bank/account.ts`.
- `tests/bank/bank-controllers.test-support.ts` becomes `tests/support/bank/bank-controllers.ts`.

About 120 files under `tests/bank/` mention these paths. 49 files mention `account.test-support`. Count them again before starting.

### Rules

- Use `git mv`, so review shows renames. Do not edit the content of any file beyond its paths, and leave no re-export files at the old paths.
- Keep the `.js` extension on every relative path (`moduleResolution: NodeNext`). ESLint's alphabetized `import/order` may require reordering import lines.
- Do not change `backend/src/` or the Jest, TypeScript or ESLint settings: they match `tests/**`, so they already cover the new folder.
- If a support file was added since this issue was written, move it by the same rule.
- Finish by searching for the old paths in `backend/`, `docs/agents/` (except `issues/` and `plans/`), `.claude/agents/` and `.github/agents/`. None may remain for what this issue moves.

### Documentation

- `docs/agents/modules/bank.md`: the "Root", "`support/`" and "Integration specs" rules.
- `docs/agents/architecture/modular-pattern.md`: the path of `build-bank-test-app.ts`.
- `docs/agents/contributing.md`: remove the note saying that some modules are still being moved.

## Notes

- 273 `jest.requireActual(...)` calls name these files in plain strings. Typecheck does not catch a wrong one; only running the specs does. Update them together with the imports.
- Files that leave `tests/bank/support/` keep their folder depth, so their paths into `src/` do not change. That includes the `jest.requireActual` call to `src/` in `in-memory-transfer-counterpart.query.ts`. The two root files go one level deeper: `'../../src/…'` becomes `'../../../src/…'`.
- In the moved helpers, `'../../account.test-support.js'` becomes `'../account.js'`.
- `in-memory/in-memory-reconciliation-repos.spec.ts` tests a double and moves with it. Jest's `testMatch` still collects it; the unchanged suite count confirms it.
- `in-memory/in-memory-bank-repos.ts` has 298 lines, close to the 300-line limit: do not add lines to it.
