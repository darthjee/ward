## Description

Part of Epic #363, which gathers all backend test support code in `backend/tests/support/<module>/`. This issue moves the Auth files. Only file locations, file names and the paths that point to them change.

**Blocked by the Database sub-issue**, which edits two Auth integration specs.

Responsible agent: **backend**.

## Problem

Auth support code lives in two places: 13 files in `tests/auth/support/`, and 5 `*test-support.ts` files at the root of `tests/auth/`, between the specs.

## Expected Behavior

- The files listed below live at their new paths, and no file or import uses the old ones.
- `yarn coverage` and `yarn test:integration` pass with the same suite and test counts as `main`, and the coverage percentages are unchanged.
- `yarn lint`, `yarn typecheck` and `yarn build` pass. The exact commands are in the CI table of `docs/agents/contributing.md`.
- The diff contains only renames, path updates, import reordering and the documentation listed below.

## Solution

### Files to move

Every file in `tests/auth/support/` moves to `tests/support/auth/` with the same name, except `authorization-request.service.test-support.ts`, which becomes `authorization-request.service.ts`.

The files at the module's test root move and lose the suffix:

| From | To |
|------|----|
| `tests/auth/auth.controller.e2e-test-support.ts` | `tests/support/auth/auth.controller.e2e.ts` |
| `tests/auth/authorization-request.controller.e2e-test-support.ts` | `tests/support/auth/authorization-request.controller.e2e.ts` |
| `tests/auth/organization.controller.e2e-test-support.ts` | `tests/support/auth/organization.controller.e2e.ts` |
| `tests/auth/owner-scoped.e2e-test-support.ts` | `tests/support/auth/owner-scoped.e2e.ts` |
| `tests/auth/repo-mock.test-support.ts` | `tests/support/auth/repo-mock.ts` |

About 54 files under `tests/auth/` mention these paths.

### Rules

- Use `git mv`, so review shows renames. Do not edit the content of any file beyond its paths, and leave no re-export files at the old paths.
- Keep the `.js` extension on every relative path (`moduleResolution: NodeNext`). ESLint's alphabetized `import/order` may require reordering import lines.
- Do not change `backend/src/` or the Jest, TypeScript or ESLint settings: they match `tests/**`, so they already cover the new folder.
- If a support file was added since this issue was written, move it by the same rule.
- Finish by searching for the old paths in `backend/`, `docs/agents/` (except `issues/` and `plans/`), `.claude/agents/` and `.github/agents/`. None may remain for what this issue moves.

### Documentation

- `docs/agents/modules/auth.md`: the "Root" and "`support/`" rules and every old path.
- `docs/agents/architecture/backend.md`: the e2e specs section (`in-memory-repo.ts` and `buildTestApp()`).

## Notes

- Files that leave `tests/auth/support/` keep their folder depth, so their paths into `src/` do not change. The five root files go one level deeper: `'../../src/…'` becomes `'../../../src/…'`, and `'./support/X.js'` becomes `'./X.js'`.
- Moved files also import each other across the two old locations (for example `'../repo-mock.test-support.js'` becomes `'./repo-mock.js'`).
