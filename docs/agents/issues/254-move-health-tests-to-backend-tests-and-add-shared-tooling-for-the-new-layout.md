# Issue: Move health tests to backend/tests and add shared tooling for the new layout

## Description

Part of Epic #253 — moving backend tests out of `backend/src/<module>/tests/` into a top-level `backend/tests/<module>/` tree.

This is the first sub-issue: it moves the smallest module, **`health`** (`backend/src/health/tests/`, 2 specs), to `backend/tests/health/`, **and** lands the shared tooling changes that let tests live in both places while the remaining modules (#255–#259) migrate. Every other module sub-issue depends on this one; #260 removes the transitional handling at the end.

`backend/tests/` is a new folder inside `backend/`, owned by the **backend** agent (no new repo-root folder).

## Problem

Jest (`rootDir: 'src'`), TypeScript (`rootDir: ./src`, `include: src/**/*.ts`) and ESLint (`eslint src`) only look under `backend/src/`, so a spec placed in `backend/tests/` would silently not run, not be type-checked and not be linted. The production image also has to scrub `src/**/tests` with a `find` after copying `backend/`.

## Expected Behavior

- `backend/tests/health/health.controller.spec.ts` and `backend/tests/health/health.service.spec.ts` exist; `backend/src/health/tests/` is gone.
- Specs under both `backend/src/**/tests/` and `backend/tests/**` are run by `yarn test` / `yarn coverage` / `yarn test:integration`, type-checked by `yarn typecheck`, and linted by `yarn lint`.
- Coverage is still collected only from `src/` and written to `backend/coverage/lcov.info`.
- `yarn build` still emits `dist/main.js` (not `dist/src/main.js`) and no test files.

## Solution

### Tooling changes

- **Jest** (`backend/jest.config.mjs`, inherited by `jest.integration.config.mjs`): `rootDir: '.'`, `roots: ['src', 'tests']`; prefix every `collectCoverageFrom` entry/exclusion with `src/` (`src/**/*.(t|j)s`, `!src/main.ts`, `!src/app.module.ts`, `!src/mail/mail.module.ts`, `!src/database/**`, spec exclusions kept); `coverageDirectory: 'coverage'` so `coverage/lcov.info` stays where CircleCI's Codacy upload expects it. Update the comments referencing paths.
- **TypeScript**: `tsconfig.json` widens `rootDir` to `.` and includes `tests/**/*.ts` (so `yarn typecheck` covers tests). `tsconfig.build.json` pins `rootDir: ./src` and `include: ["src/**/*.ts"]` so `nest build` keeps emitting `dist/main.js` — `server`, `migration:run:prod` and `bin/server.sh` depend on that. Keep the `src/**/tests/**` exclude until #260.
- **ESLint**: `lint` / `lint_fix` scripts in `backend/package.json` become `eslint src tests`. `backend/eslint.config.mjs` sets no `parserOptions.project` (not type-aware), so no tsconfig wiring is needed; the spec-specific override (`**/*.spec.ts`, `**/*.e2e-spec.ts`, `**/*.integration-spec.ts`) is glob-based and applies under `tests/` unchanged.

### Move the health specs

`git mv` both files to `backend/tests/health/`. Rewrite imports: `../../core/...` → `../../src/core/...` and `../health.*.js` → `../../src/health/health.*.js`. No other change to test content.

### Agent instructions (transitional)

Update the spec-location rule in `.claude/agents/backend.md` (the "Spec files live in `src/<module>/tests/`…" bullet, and the `backend/src/*/tests/` scope line) so that, during the migration, new specs go in `backend/tests/<module>/` for modules already moved (initially `health`) and in `src/<module>/tests/` otherwise. The full rewrite of docs and agent instructions stays in #260.

### Conventions (from Epic #253)

- Target layout: `backend/src/<module>/tests/<sub>/…` → `backend/tests/<module>/<sub>/…`, preserving the subtree. Use `git mv`.
- Moved specs use **plain relative imports** into `src/` with the explicit `.js` suffix. No path alias.

### Acceptance criteria

- Before vs after: `yarn test` and `yarn test:integration` report the same number of test suites and tests.
- `yarn coverage` percentages unchanged; no `tests/` file appears in the coverage report.
- `yarn lint` and `yarn typecheck` pass and cover `tests/`.
- `yarn build` still emits `dist/main.js` and no test files.
- CircleCI `backend_tests`, `backend_integration`, `backend_checks` (lint), `backend_typecheck` and `backend_build` all stay green.

Responsible agent: **backend**.

## Benefits

- Unblocks #255–#259: each module move becomes a pure file move + import rewrite.
- Separates production and test code under `backend/`, a step towards dropping tests from the production image with a single `rm -rf tests` (#260).
