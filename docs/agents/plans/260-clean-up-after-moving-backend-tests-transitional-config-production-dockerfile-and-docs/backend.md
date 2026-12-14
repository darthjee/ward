# Backend Plan: Clean up after moving backend tests: transitional config, production Dockerfile and docs

Main plan: [plan.md](plan.md)

## Shared contracts

- `jest.config.mjs`:
  - Keep `roots: ['src', 'tests']`. Keeping `src` is what makes untested source files show
    up in the coverage report.
  - Use `testMatch: ['<rootDir>/tests/**/*.{spec,e2e-spec}.ts']` with no `testRegex`.
- `jest.integration.config.mjs`: use
  `testMatch: ['<rootDir>/tests/**/*.integration-spec.ts']` with no `testRegex`.
- `collectCoverageFrom` is unchanged except that the three dead spec-pattern excludes go.
- `tsconfig.build.json` `exclude` becomes `["node_modules", "dist"]`, and `rootDir`/`include`
  stay as they are. The build never reads `tests/`, and infra relies on that when it deletes
  `tests/` in the production builder.

## Implementation Steps

### Step 1 — Restrict Jest spec discovery to `backend/tests/`

In `backend/jest.config.mjs`:

- Replace `testRegex: '.*\\.(spec|e2e-spec)\\.ts$'` with
  `testMatch: ['<rootDir>/tests/**/*.{spec,e2e-spec}.ts']`. Use brace expansion: it is the
  documented, unambiguous micromatch form.
- Keep `roots: ['src', 'tests']`. Do **not** reduce it to `['tests']`. The issue requires
  `src` in roots so that coverage still lists files no spec touches.
- In `collectCoverageFrom`:
  - Drop `!src/**/*.spec.ts`, `!src/**/*.e2e-spec.ts` and `!src/**/*.integration-spec.ts`.
  - Keep `src/**/*.(t|j)s`, `!src/main.ts`, `!src/app.module.ts`, `!src/mail/mail.module.ts`
    and `!src/database/**`.
  - Update the comments so they no longer mention specs under `src/`.

In `backend/jest.integration.config.mjs`:

- Replace the `testRegex: '.*\\.integration-spec\\.ts$'` override with
  `testMatch: ['<rootDir>/tests/**/*.integration-spec.ts']`.
- Make sure no `testRegex` survives. It is not inherited any more, but `testRegex` and
  `testMatch` together make Jest error out.

Why the patterns are safe:

- `*.{spec,e2e-spec}.ts` cannot match `*.integration-spec.ts`, because the character before
  `spec` there is `-`, not `.`.
- It does not match the support files `tests/bank/support/account-type-spec.ts`,
  `tests/database/integration/schema-inspection.ts` or the `*-e2e.ts` helpers.
- These are the same exclusions the current regex makes.

Before the change, record the counts:

- Unit run: 182 `*.spec.ts` and 83 `*.e2e-spec.ts` files.
- Integration run: 31 `*.integration-spec.ts` files.
- Coverage summary: file list and percentages.

Confirm that all of them are identical after the change.

### Step 2 — Drop dead excludes from `tsconfig.build.json`

In `backend/tsconfig.build.json`:

- Remove `**/*.spec.ts`, `**/*.e2e-spec.ts` and `src/**/tests/**` from `exclude`, leaving
  `["node_modules", "dist"]`.
- `include: ["src/**/*.ts"]` and `rootDir: ./src` already keep `tests/` out of `dist/`.
  `tsconfig.json` and `eslint.config.mjs` already cover `src` + `tests` and need no change.
- Confirm that `yarn build` produces the same `dist/` (no spec output) and that
  `yarn typecheck` and `yarn lint` pass.

## Files to Change

- `backend/jest.config.mjs`: `testRegex` becomes `testMatch` restricted to `tests/`, the dead
  coverage excludes go and the comments are updated.
- `backend/jest.integration.config.mjs`: `testRegex` becomes `testMatch` restricted to
  `tests/**/*.integration-spec.ts`.
- `backend/tsconfig.build.json`: the dead `exclude` entries go.

## CI Checks

- `backend`: `docker-compose run --rm ward_tests yarn test` and
  `docker-compose run --rm ward_tests yarn coverage` (CI job: `backend_tests`)
- `backend`: `docker-compose run --rm ward_tests yarn test:integration` (CI job:
  `backend_integration`)
- `backend`: `docker-compose run --rm ward_tests yarn lint` (CI job: `backend_checks`)
- `backend`: `docker-compose run --rm ward_tests yarn typecheck` (CI job: `backend_typecheck`)
- `backend`: `docker-compose run --rm ward_tests yarn build` (CI job: `backend_build`)

## Notes

- Run every command through `docker-compose run`, never on the host.
- The acceptance criterion is unchanged test counts and unchanged coverage. Compare the
  before/after outputs explicitly and do not just check that the runs pass.
