# Issue: Clean up after moving backend tests: transitional config, production Dockerfile and docs

## Description

Part of Epic #253: the final cleanup now that every module's tests have moved from `backend/src/<module>/tests/` to `backend/tests/<module>/`. All module sub-issues (`health`, `core`, `mail`, `database`, `auth`, `bank`) are merged and no `backend/src/**/tests` directory remains.

## Problem

Config, the production image and docs still carry leftovers from the transitional layout:

- `backend/tsconfig.build.json` excludes `src/**/tests/**`, `**/*.spec.ts` and `**/*.e2e-spec.ts`, all dead now that `include` is `src/**/*.ts` and no spec lives under `src/`.
- `backend/jest.config.mjs` discovers specs anywhere under its `roots` (`src`, `tests`) via `testRegex`, so a spec accidentally added under `src/` would still run; its `collectCoverageFrom` keeps dead `!src/**/*.spec.ts`, `!src/**/*.e2e-spec.ts`, `!src/**/*.integration-spec.ts` excludes. `backend/jest.integration.config.mjs` has the same unrestricted `testRegex`.
- `dockerfiles/production_ward/Dockerfile` still runs `find src -type d -name tests -exec rm -rf {} +` in the builder stage, and leaves `backend/tests/` in the image.
- Stale docs and agent instructions:
  - `docs/agents/environment-variables.md` (WARD_TEST_MYSQL_* rows) points to `backend/src/database/tests/integration/`.
  - `docs/agents/architecture/backend.md` describes the old build exclude (Build section) and the old integration harness path (`src/database/tests/integration/`).
  - `.claude/agents/backend.md` still describes the spec location as transitional (Epic #253), lists only some modules as moved, and mentions the `src/**/tests/**` exclude.
  - `AGENTS.md` and `docs/agents/folder-structure.md` list `tests/` as part of a module's / `src/core/` folder structure.

## Expected Behavior

- `backend/src/` holds only source; `backend/tests/` holds only specs and test support, and only specs under `backend/tests/` are run.
- The coverage report is unchanged: it still includes every file under `src/` (including files no spec touches).
- The production image contains neither `tests/` nor any spec file.
- Docs and agent instructions describe the final layout with no transitional wording.

## Solution

- **Jest (backend agent)**: keep `roots: ['src', 'tests']` (keeping `src` in roots is what lets untested source files appear in the coverage report). Replace `testRegex` with `testMatch: ['<rootDir>/tests/**/*.(spec|e2e-spec).ts']` in `jest.config.mjs`, and restrict `jest.integration.config.mjs` likewise to `<rootDir>/tests/**/*.integration-spec.ts`. Drop the dead spec-pattern excludes from `collectCoverageFrom` (keep the `main.ts`, `app.module.ts`, `mail.module.ts`, `database/**` excludes).
- **tsconfig (backend agent)**: in `backend/tsconfig.build.json`, drop `src/**/tests/**`, `**/*.spec.ts` and `**/*.e2e-spec.ts` from `exclude`. ESLint and `tsconfig.json` already cover `src` + `tests` and need no change.
- **Production image (infra agent)**: in `dockerfiles/production_ward/Dockerfile`, replace `RUN find src -type d -name tests -exec rm -rf {} +` with `RUN rm -rf tests` in the builder stage. Do not use a root `.dockerignore`: the build context is the repo root and is shared by the dev images, which need the tests.
- **Docs (architect)**: fix the stale references listed above, and re-grep `docs`, `.claude/agents` and `AGENTS.md` for any other `src/<module>/tests`, `src/**/tests` or "transitional"/Epic #253 spec-location wording (excluding `docs/agents/issues` and `docs/agents/plans`).

Out of scope: restructuring the backend into `src/lib` + `src/tests` (considered and rejected: it doesn't change how Jest separates specs from source and would churn every import again); a separate CI guard against specs under `src/` (the `testMatch` restriction already prevents them from running).

### Acceptance criteria

- `yarn test`, `yarn test:integration`, `yarn coverage`, `yarn lint`, `yarn typecheck`, `yarn build` all pass with unchanged test counts and unchanged coverage (same file list and percentages).
- The production image builds and contains no `tests/` folder and no spec files.
- `grep -rn "src/.*/tests" docs .claude/agents AGENTS.md` (outside `docs/agents/issues` and `docs/agents/plans`) returns nothing stale.

Responsible agents: **backend** (Jest/tsconfig), **infra** (Dockerfile), **architect** (docs).

## Benefits

- No dead transitional config left behind.
- A clear, enforced split: only `backend/tests/` is scanned for specs, while coverage still reports on all of `src/`.
- A leaner production image, and docs that match the real layout.
