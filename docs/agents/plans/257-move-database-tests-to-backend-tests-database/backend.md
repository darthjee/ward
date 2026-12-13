# Backend Plan: Move database tests to backend/tests/database

Main plan: [plan.md](plan.md)

## Overview
Part of Epic #253. Relocate the `database` module's tests from `backend/src/database/tests/` to
`backend/tests/database/`, preserving the subtree, so production and test code are separated.
Only import specifiers and filesystem paths change; test content stays identical.

## Context
- #254 (merged) already moved `health` and set up the shared tooling:
  - `jest.config.mjs` has `roots: ['src', 'tests']`; `jest.integration.config.mjs` spreads it
    with `testRegex '.*\.integration-spec\.ts$'`, so it already finds `tests/**`.
  - `tsconfig.json` includes `tests/**/*.ts`; `tsconfig.build.json` only includes `src/**`, so
    nothing under `tests/` reaches `dist/`.
  - `eslint.config.mjs` is glob-based and `yarn lint` runs `eslint src tests`.
  - `collectCoverageFrom` covers only `src/**`; the database test helpers were already excluded
    via `!src/database/**`, so coverage figures should not change.
- Current layout (57 files):
  - Top level (21): 19 `*-migration.spec.ts`, `mysql-ssl.spec.ts`, `fake-query-runner.ts`.
  - `integration/` (31): 29 `*.integration-spec.ts`, plus `test-data-source.ts` and
    `schema-inspection.ts`.
  - `integration/support/` (5): `account-details-table.behavior.ts`, `bank-seed.ts`,
    `bill-payments-setup.ts`, `migrated-data-source.ts`, `reconciliation-seed.ts`.
- `test-data-source.ts` imports entities and migrations as classes (no globs), so only the
  explicit imports need rewriting.
- Conventions (Epic #253): plain relative imports into `src/` with the explicit `.js` suffix, no
  path alias, `git mv` so history follows.

## Implementation Steps

### Step 1 — Move the folder and rewrite imports/paths in the moved files
1. `git mv backend/src/database/tests backend/tests/database`.
2. Rewrite relative imports. Every import that leaves the test tree gains one `../` plus `src/`;
   sibling imports (`./fake-query-runner.js`, `./test-data-source.js`, `./schema-inspection.js`,
   `./support/*.js`, `../test-data-source.js`, `./bank-seed.js`) stay unchanged.
   - Top level (`tests/database/`):
     - `../migrations/<f>.js` -> `../../src/database/migrations/<f>.js` (19)
     - `../mysql-ssl.js` -> `../../src/database/mysql-ssl.js` (1)
   - `integration/` (`tests/database/integration/`):
     - `../../../<mod>/...` (`auth/entities/*`, `bank/**`, `core/owner/owner-context.js`) ->
       `../../../src/<mod>/...` (about 130)
     - `../../data-source.js` (in `test-data-source.ts`) -> `../../../src/database/data-source.js`
     - `../../migrations/<f>.js` -> `../../../src/database/migrations/<f>.js` (33)
   - `integration/support/` (`tests/database/integration/support/`):
     - `../../../../bank/...` -> `../../../../src/bank/...` (11)
3. In `integration/migrations-registry.integration-spec.ts`, change
   `join(__dirname, '..', '..', 'migrations')` to
   `join(__dirname, '..', '..', '..', 'src', 'database', 'migrations')`. This is the only
   filesystem path in the moved files (other `join(` calls are `Array.prototype.join` on SQL).
4. Grep the moved tree for any remaining specifier that does not resolve (e.g. run
   `yarn typecheck`) and fix it.

### Step 2 — Update external importers, comments, and verify
1. Update the two importers of `test-data-source.ts` (wherever the `auth` tests live at
   implementation time — re-grep for `database/tests/` first, in both `src/` and `tests/`):
   - `backend/src/auth/tests/integration/token-rotation.integration-spec.ts`
   - `backend/src/auth/tests/integration/session.service.integration-spec.ts`
   From `'../../../database/tests/integration/test-data-source.js'` to
   `'../../../../tests/database/integration/test-data-source.js'` (adjust the depth if the `auth`
   tests have already moved to `backend/tests/auth/`, in which case it becomes
   `'../../database/integration/test-data-source.js'`).
2. Update the comment in `backend/jest.integration.config.mjs` that names
   `src/database/tests/integration/test-data-source.ts` to
   `tests/database/integration/test-data-source.ts`.
3. Verify against the acceptance criteria: record suite/test counts from `yarn test` and
   `yarn test:integration` on the base commit and compare after; `yarn coverage` percentages
   unchanged and no `tests/` file in the report; `yarn lint` and `yarn typecheck` pass;
   `yarn build` emits `dist/main.js` and no test files; `backend/src/database/tests/` is gone.

## Files to Change
- `backend/src/database/tests/**` -> `backend/tests/database/**` — `git mv`, import rewrites.
- `backend/tests/database/integration/migrations-registry.integration-spec.ts` — repoint the
  `__dirname` migrations path at `src/database/migrations`.
- `backend/tests/database/integration/test-data-source.ts` — rewrite `data-source`, migration
  and entity imports into `src/`.
- `backend/src/auth/tests/integration/token-rotation.integration-spec.ts` — update the
  `test-data-source` import.
- `backend/src/auth/tests/integration/session.service.integration-spec.ts` — update the
  `test-data-source` import.
- `backend/jest.integration.config.mjs` — update the path in the comment only.

## CI Checks
- `backend`: `docker-compose run --rm ward_tests yarn coverage` (CI job: `backend_tests`)
- `backend`: `docker-compose run --rm ward_tests yarn test:integration` (CI job: `backend_integration`)
- `backend`: `docker-compose run --rm ward_tests yarn lint` (CI job: `backend_checks`)
- `backend`: `docker-compose run --rm ward_tests yarn typecheck` (CI job: `backend_typecheck`)
- `backend`: `docker-compose run --rm ward_tests yarn build` (CI job: `backend_build`)

## Notes
- Out of scope: references in `docs/agents/architecture/backend.md` and
  `docs/agents/environment-variables.md` are left to cleanup sub-issue #260.
- No Jest / tsconfig / ESLint / package.json / CircleCI change is expected; if one turns out to
  be needed, that contradicts the #254 setup and should be flagged rather than patched ad hoc.
- `__dirname` keeps working because `@swc/jest` compiles to CommonJS.
- Pre-existing, not addressed here: `dockerfiles/production_ward/Dockerfile` strips only
  `src/**/tests`, while top-level `backend/tests/` is still copied into the production image
  (already true for `tests/health` since #254). This move adds more test code to the image; the
  Epic #253 goal of dropping tests in one step belongs to the `infra` agent / a later sub-issue.
