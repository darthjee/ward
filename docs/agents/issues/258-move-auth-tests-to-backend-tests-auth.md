# Issue: Move auth tests to backend/tests/auth

## Description

Part of Epic #253 — moving backend tests out of `backend/src/<module>/tests/` into a top-level `backend/tests/<module>/` tree, so production and test code are separated and the production image can drop tests in one step.

Move **`auth`** (`backend/src/auth/tests/`, 78 files across `./`, `integration/` and `support/`) to `backend/tests/auth/`, rewriting imports into `src/`.

Depends on #254 (health, **merged**), which landed the shared Jest / tsconfig / ESLint changes that find tests in both `src/` and `tests/`.

## Specifics

- Includes `support/`, `integration/` and the `*-test-support.ts` / `*.e2e-test-support.ts` helpers; keep them next to the specs that use them.
- No other module's tests import from `auth/tests/`, so this move touches only the `auth` files.
- The one cross-module test import: `integration/token-rotation.integration-spec.ts` and `integration/session.service.integration-spec.ts` import `database/tests/integration/test-data-source.ts`.
  - If #257 (database) has already merged, point them to `tests/database/integration/test-data-source.js`.
  - Otherwise, point them to `../../../src/database/tests/integration/test-data-source.js`; #257 updates them when it moves.

## Conventions (from Epic #253)

- Target layout: `backend/src/<module>/tests/<sub>/…` → `backend/tests/<module>/<sub>/…`, preserving the subtree (`support/`, `integration/`, `fixtures/`, …). Use `git mv` so history follows.
- Moved specs use **plain relative imports** into `src/` with the explicit `.js` suffix (e.g. `../../src/auth/entities/user.entity.js`). No path alias.
- No change to test content beyond import paths and filesystem paths.

## Acceptance criteria

- Before vs after: `yarn test` and `yarn test:integration` report the same number of test suites and tests.
- `yarn coverage` percentages unchanged; no `tests/` file appears in the coverage report.
- `yarn lint` and `yarn typecheck` pass and cover the moved files.
- `yarn build` still emits `dist/main.js` and no test files.
- `backend/src/auth/tests/` no longer exists.

Responsible agent: **backend**.
