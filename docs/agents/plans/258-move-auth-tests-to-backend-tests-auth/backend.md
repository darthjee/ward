# Backend Plan: Move auth tests to backend/tests/auth

Main plan: [plan.md](plan.md)

## Overview
Part of Epic #253. Move `backend/src/auth/tests/` (78 files) to `backend/tests/auth/`, preserving the subtree, using plain relative imports with the explicit `.js` suffix into `src/`. No change to test content beyond import paths. Follows the pattern of #254 (`backend/tests/health/`).

## Context
- #254 (merged, commit `003eb6b`) already made the tooling generic:
  - `backend/jest.config.mjs`: `rootDir: '.'`, `roots: ['src', 'tests']`, `moduleNameMapper` strips `.js` from relative imports; `jest.integration.config.mjs` spreads it and only swaps `testRegex`, so `tests/auth/integration/*.integration-spec.ts` is found.
  - `backend/tsconfig.json` includes `tests/**/*.ts`; `backend/tsconfig.build.json` only includes `src/**/*.ts`, so moved files leave the build automatically.
  - `backend/package.json` lint runs `eslint src tests`; ESLint globs are `**/*.ts` with the relaxed override for `*.spec.ts` / `*.e2e-spec.ts` / `*.integration-spec.ts`.
  - No Dockerfile, CircleCI, Makefile or docker-compose path references.
- No code outside `auth/tests/` imports from it.
- #257 (database) has **not** merged, so `database/tests/integration/test-data-source.js` still lives under `src/`.
- Inventory (78 files):
  - Top level (64): 58 specs (`*.spec.ts`, `*.e2e-spec.ts`) + 6 helpers (`auth.controller.e2e-test-support.ts`, `authorization-request.controller.e2e-test-support.ts`, `authorization-request.service.test-support.ts`, `organization.controller.e2e-test-support.ts`, `owner-scoped.e2e-test-support.ts`, `repo-mock.test-support.ts`).
  - `integration/` (2): `session.service.integration-spec.ts`, `token-rotation.integration-spec.ts`.
  - `support/` (12): `account-service-setup.ts`, `admin-review-e2e.ts`, `admin-service-setup.ts`, `auth-requests.ts`, `auth-service-setup.ts`, `build-auth-test-app.ts`, `error-body.ts`, `in-memory-organization-repos.ts`, `in-memory-repo.ts`, `in-memory-session-lookup.ts`, `password-reset-service-setup.ts`, `refresh-token-rows.ts`.
- All relative imports already end in `.js`; there are no `jest.mock`, `require(`, dynamic `import(`, `__dirname`, `path.*`, `readFileSync` or glob usages to rewrite.

## Steps

- [01 — Capture baseline numbers](backend/01-capture-baseline.md)
- [02 — Move files and rewrite imports](backend/02-move-files-and-rewrite-imports.md)
- [03 — Update path references in docs and comments](backend/03-update-path-references.md)
- [04 — Verify against the baseline](backend/04-verify.md)

## CI Checks
- `backend`: `docker-compose run --rm ward_tests yarn coverage` (CI job: `backend_tests`)
- `backend`: `docker-compose run --rm ward_tests yarn test:integration` (CI job: `backend_integration`; `ward_tests` depends on `ward_mysql_test`)
- `backend`: `docker-compose run --rm ward_tests yarn lint` (CI job: `backend_checks`)
- `backend`: `docker-compose run --rm ward_tests yarn typecheck` (CI job: `backend_typecheck`)
- `backend`: `docker-compose run --rm ward_tests yarn build` (CI job: `backend_build`)

## Notes
- **Coverage will shift.** `collectCoverageFrom` is `src/**/*.(t|j)s` minus specs, `main`, `app.module`, `mail.module` and `database/**`, with no `!src/**/tests/**` exclusion. The 18 non-spec helpers (6 `*-test-support.ts` + 12 `support/*.ts`) are counted in coverage today and drop out after the move. Totals and possibly percentages will change slightly; this is expected and caused by the issue's own goal ("no `tests/` file appears in the coverage report"). Record before/after numbers in the PR and call out that the delta comes from those helpers leaving the denominator; do not add an exclusion or other config change to compensate.
- Do not rewrite the string `'../x'` in `organization-invalidation.spec.ts` (around line 17) — it is test data, not an import.
- In `support/`, `'../repo-mock.test-support.js'` and `'../auth.controller.e2e-test-support.js'` are test-to-test imports and stay unchanged, while `'../../<x>.js'` points into `src/auth` and must be rewritten. Easy to confuse.
- When #257 merges after this, it must repoint the two integration specs from `../../../src/database/tests/integration/test-data-source.js` to `../database/integration/test-data-source.js`.
- Do not touch the external GitHub URL comment in `support/in-memory-session-lookup.ts`.
- Never run `yarn` on the host; always go through `docker-compose run --rm ward_tests`.
