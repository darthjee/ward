# Issue: Move database tests to backend/tests/database

## Description

Part of Epic #253: moving backend tests out of `backend/src/<module>/tests/` into a top-level `backend/tests/<module>/` tree, so production and test code are separated and the production image can drop tests in one step.

Move **`database`** (`backend/src/database/tests/`, 57 files across `./`, `integration/` and `integration/support/`) to `backend/tests/database/`, rewriting imports into `src/`.

Depends on the `health` sub-issue (#254, merged), which landed the shared Jest / tsconfig / ESLint changes that find tests in both `src/` and `tests/`.

## Solution

### Specifics

- `git mv backend/src/database/tests backend/tests/database`, preserving the subtree (`integration/`, `integration/support/`, the top-level migration specs, `fake-query-runner.ts`).
- Rewrite every relative import in the moved files to point into `src/` (`src/database/…`, and also `src/auth/…` and `src/bank/…` entities, queries and handlers that the integration specs use).
- `integration/migrations-registry.integration-spec.ts` builds `join(__dirname, '..', '..', 'migrations')`; repoint it at `src/database/migrations` from its new location.
- `integration/test-data-source.ts` is imported by `auth/tests/integration/token-rotation.integration-spec.ts` and `auth/tests/integration/session.service.integration-spec.ts`. Update those imports in the same PR, wherever the `auth` tests live at that point (and any other importer at the time).
- Update the `backend/jest.integration.config.mjs` comment that names `src/database/tests/integration/test-data-source.ts`.

### Out of scope

- References in `docs/agents/architecture/backend.md` and `docs/agents/environment-variables.md` are left to the cleanup sub-issue #260.

### Conventions (from Epic #253)

- Target layout: `backend/src/<module>/tests/<sub>/…` → `backend/tests/<module>/<sub>/…`, preserving the subtree. Use `git mv` so history follows.
- Moved specs use **plain relative imports** into `src/` with the explicit `.js` suffix (e.g. `../../src/auth/entities/user.entity.js`). No path alias.
- No change to test content beyond import paths and filesystem paths.

### Acceptance criteria

- Before vs after: `yarn test` and `yarn test:integration` report the same number of test suites and tests.
- `yarn coverage` percentages unchanged; no `tests/` file appears in the coverage report.
- `yarn lint` and `yarn typecheck` pass and cover the moved files.
- `yarn build` still emits `dist/main.js` and no test files.
- `backend/src/database/tests/` no longer exists.

Responsible agent: **backend**.
