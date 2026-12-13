# Issue: Move core tests to backend/tests/core

## Description

Part of Epic #253: move backend tests out of `backend/src/<module>/tests/` into a top-level `backend/tests/<module>/` tree. This separates production code from test code, so the production image can drop all tests in one step.

Move **`core`** (`backend/src/core/tests/`, 36 files) to `backend/tests/core/`, rewriting imports into `src/`.

The shared Jest / tsconfig / ESLint changes that find tests in both `src/` and `tests/` already landed with the `health` sub-issue (#254, closed), so this issue only moves files.

## Expected Behavior

- `backend/tests/core/` mirrors the old subtree: `app.module.spec.ts`, `lazy-module-loader.spec.ts`, `auth/`, `cache/`, `config/`, `http/`, `logging/`, `owner/`, `support/`, `validation/`.
- `backend/src/core/tests/` no longer exists.
- Test behaviour is unchanged.

### Acceptance criteria

- Before vs after: `yarn test` and `yarn test:integration` report the same number of test suites and tests.
- `yarn coverage` percentages are unchanged, and no `tests/` file appears in the coverage report.
- `yarn lint` and `yarn typecheck` pass and cover the moved files.
- `yarn build` still emits `dist/main.js` and no test files.
- The coverage specs (`cache/cache-policy.coverage.spec.ts`, `owner/min-org-role.coverage.spec.ts`) still discover every controller in `KNOWN_CONTROLLERS`.

Responsible agent: **backend**.

## Solution

### Conventions (from Epic #253)

- Target layout: `backend/src/<module>/tests/<sub>/…` → `backend/tests/<module>/<sub>/…`, keeping the subtree. Use `git mv` so history follows.
- Moved specs use **plain relative imports** into `src/` with the explicit `.js` suffix (e.g. `../../../src/core/owner/owner-context.js`). No path alias.
- No change to test content beyond import paths and filesystem paths.

### Filesystem path in `support/route-discovery.ts`

`route-discovery.ts` computes the source root from its own location: `SRC_ROOT = resolve(__dirname, '..', '..', '..')`. After the move to `backend/tests/core/support/`, it must become `resolve(__dirname, '..', '..', '..', 'src')`. Otherwise the controller walk scans `backend/` (including `node_modules`) or finds nothing.

Keep the existing `tests` folder skip in `findControllerFiles`: other modules still have `src/<module>/tests/` until their own sub-issues land, and #260 handles transitional cleanup. Update the header comment's `core/tests/` mention to `tests/core/`.

### Cross-module impact

No test outside `src/core/tests/` imports from it, including `support/console-spies.test-support.ts` and `support/route-discovery.ts`, so no other module's specs need edits.
