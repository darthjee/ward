# Issue: Move bank tests to backend/tests/bank

## Description

Part of Epic #253: move backend tests out of `backend/src/<module>/tests/` into a top-level `backend/tests/<module>/` tree. This separates production code from test code, so the production image can drop tests in one step.

Move **`bank`** (`backend/src/bank/tests/`, 191 files, a flat folder plus `support/`) to `backend/tests/bank/`, rewriting imports into `src/`.

The shared Jest / tsconfig / ESLint changes that find tests in both `src/` and `tests/` already landed with the `health` sub-issue (#254). This issue depends on them.

## Specifics

- Deliver it as **one PR**. The diff is almost all renames with a few changed import lines per file, and a split would leave bank tests half in `src/` and half in `tests/` for a while.
- `support/` (in-memory queries and other helpers shared by the bank specs) moves along to `backend/tests/bank/support/`.
- Module specifiers inside `jest.mock(...)` / `jest.requireActual(...)` calls also need rewriting, e.g. `jest.mock('../ledger.query.js', () => jest.requireActual('./support/in-memory-ledger.query.js'))` becomes `jest.mock('../../src/bank/ledger.query.js', …)`. `./support/…` paths stay relative to the spec. If a mock path is missed, the real module is silently used instead of the mock.
- Bank specs do not import from other modules' `tests/` folders, so this issue does not depend on the core/auth/database/mail sub-issues.

## Conventions (from Epic #253)

- Target layout: `backend/src/<module>/tests/<sub>/…` → `backend/tests/<module>/<sub>/…`, keeping the subtree (`support/`, …). Use `git mv` so history follows.
- Moved specs use **plain relative imports** into `src/` with the explicit `.js` suffix (e.g. `../../src/bank/entities/account.entity.js`). No path alias.
- Test content changes only in import paths and filesystem paths.

## Acceptance criteria

- Before vs after: `yarn test` and `yarn test:integration` report the same number of test suites and tests.
- `yarn coverage` percentages unchanged; no `tests/` file appears in the coverage report.
- `yarn lint` and `yarn typecheck` pass and cover the moved files.
- `yarn build` still emits `dist/main.js` and no test files.
- `backend/src/bank/tests/` no longer exists.

Responsible agent: **backend**.
