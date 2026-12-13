# Plan: Move mail tests to backend/tests/mail

Issue: [256-move-mail-tests-to-backend-tests-mail.md](../../issues/256-move-mail-tests-to-backend-tests-mail.md)

## Overview
Move `backend/src/mail/tests/` to `backend/tests/mail/`, preserving the subtree (`support/`,
`fixtures/`), so production and test code are separated. Only import paths and one filesystem
path change; test content stays the same.

## Context
- Epic #253 moves backend tests from `backend/src/<module>/tests/` to `backend/tests/<module>/`.
  #254 (commit 003eb6b, health) already landed the shared tooling:
  - `backend/jest.config.mjs`: `roots: ['src', 'tests']`, coverage collected from `src/**` only,
    `moduleNameMapper` strips `.js` from relative imports.
  - `backend/jest.integration.config.mjs` only matches `*.integration-spec.ts` (mail has none).
  - `backend/tsconfig.json` includes `tests/**/*.ts`; `backend/tsconfig.build.json` only includes
    `src/**/*.ts`, so nothing under `tests/` reaches `dist/`.
  - The lint script runs `eslint src tests`.
  - `backend/nest-cli.json` copies `mail/templates/**/*` (relative to `src`) as assets. This is
    unchanged, and the fixtures were never part of it.
- Conventions: use `git mv`, use plain relative imports into `src/` with an explicit `.js` suffix,
  use no path alias, and change nothing in test content beyond paths.
- Nothing outside `backend/src/mail/tests/` imports from it.

## Steps

- [01 — Move the files with git mv](backend/01-move-files.md)
- [02 — Rewrite imports and filesystem paths](backend/02-rewrite-imports-and-paths.md)
- [03 — Update docs referencing the old paths](backend/03-update-docs.md)
- [04 — Verify parity](backend/04-verify-parity.md)

## CI Checks
- `backend`: `docker-compose run --rm ward_tests yarn coverage` (CI job: `backend_tests`)
- `backend`: `docker-compose run --rm ward_tests yarn lint` (CI job: `backend_checks`)
- `backend`: `docker-compose run --rm ward_tests yarn typecheck` (CI job: `backend_typecheck`)
- `backend`: `docker-compose run --rm ward_tests yarn build` (CI job: `backend_build`)
- `backend`: `docker-compose run --rm ward_tests yarn test:integration` (CI job:
  `backend_integration`; needs `ward_mysql_test`. Mail has no integration specs, so this is only
  a regression check.)

## Notes
- Never run `yarn` on the host. Run everything through `docker-compose run --rm ward_tests ...`.
  During exploration, the `ward_tests` container had no `node_modules` (`jest: not found`). Run
  `docker-compose run --rm ward_tests yarn install` (or rebuild the image) before taking the
  baseline counts.
- `support/*.ts` files are not specs, so ESLint's non-spec rules (JSDoc, etc.) still apply to
  them, exactly as they do today under `src/`.
- Out of scope (pre-existing since #254, not mail-specific):
  `dockerfiles/production_ward/Dockerfile` copies all of `./backend/` and only strips
  `src/**/tests`, so the top-level `backend/tests/` ends up in the production image. This is an
  `infra` follow-up for the epic, not part of this issue.
- Step 03 touches `docs/agents/modules/mail.md` (architect scope) and
  `.claude/agents/backend.md` (#254 had backend update that file). Backend may make both edits as
  part of this issue; they are documentation-only.
