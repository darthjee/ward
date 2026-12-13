# Backend Plan: Move core tests to backend/tests/core

Main plan: [plan.md](plan.md)

## Overview
Relocate `backend/src/core/tests/` (36 files) to `backend/tests/core/`, keeping the subtree. Only import paths and the one filesystem path in `route-discovery.ts` change. Test content and behaviour stay the same.

## Context
- Epic #253 separates production code from test code, so the production image can drop every test in one step.
- #254 (health) already set up the shared config:
  - `jest.config.mjs` has `roots: ['src', 'tests']`, and `collectCoverageFrom` covers only `src/**`.
  - `tsconfig.json` includes `tests/**/*.ts`.
  - `tsconfig.build.json` covers only `src/**`.
  - `yarn lint` runs `eslint src tests`.
  - `jest.integration.config.mjs` inherits `roots`.
- Nothing else is needed for `tests/core/`. The moved health specs show the import style to follow, for example `'../../src/health/health.service.js'`.
- No spec outside `src/core/tests/` imports from it. There are no `jest.mock` calls with relative paths, no `import.meta` and no on-disk fixtures. The only filesystem path is `SRC_ROOT` in `support/route-discovery.ts`.

## Steps

- [01 — Move the files and rewrite imports](backend/01-move-files-and-rewrite-imports.md)
- [02 — Fix SRC_ROOT in route-discovery](backend/02-fix-route-discovery-src-root.md)
- [03 — Update references to the old path](backend/03-update-references.md)
- [04 — Verify parity](backend/04-verify-parity.md)

## CI Checks
Run every command from the repo root through docker-compose. Never run yarn on the host.
- `backend`: `docker-compose run --rm ward_tests yarn coverage` (CI job: `backend_tests`)
- `backend`: `docker-compose run --rm ward_tests yarn test:integration` (CI job: `backend_integration`)
- `backend`: `docker-compose run --rm ward_tests yarn lint` (CI job: `backend_checks`)
- `backend`: `docker-compose run --rm ward_tests yarn typecheck` (CI job: `backend_typecheck`)
- `backend`: `docker-compose run --rm ward_tests yarn build` (CI job: `backend_build`)

## Notes
- **Coverage may shift slightly, and that is expected.** `collectCoverageFrom` excludes only spec patterns. So `src/core/tests/support/route-discovery.ts` and `console-spies.test-support.ts` are probably counted in coverage today. Once they move out of `src/`, they drop out of the report and the totals can change a little. Compare the per-file lists before and after: every `src/` production file should keep its percentage, and the only difference should be the two support helpers disappearing.
- Core has no `*.integration-spec.ts` files, so suite counts for `yarn test:integration` must be identical.
- Keep the `tests` folder skip in `findControllerFiles`. Other modules still have `src/<module>/tests/` until their own sub-issues land, and #260 handles the transitional cleanup.
- Step 03 touches files outside `backend/`. The architect owns `docs/agents/`. `.claude/agents/backend.md` and `.github/agents/backend.agent.md` are agent definitions that the architect also maintains. The backend agent may make these one-line path edits during the fix, or hand them to the architect.
