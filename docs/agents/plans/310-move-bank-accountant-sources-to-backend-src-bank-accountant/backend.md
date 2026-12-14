# Backend Plan: Move bank accountant sources to backend/src/bank/accountant

Main plan: [plan.md](plan.md)

## Overview
Use `git mv` to move the accountant concern out of the flat `backend/src/bank/` into `backend/src/bank/accountant/`, and its DTOs into `backend/src/bank/accountant/dto/`. Then fix every relative import and `jest.mock(...)` path that breaks. Record baseline counts and coverage before and after the move, in the shape #261 used.

## Context
- Part of Epic #297. This is the first of nine sequential moves (#310 → #318) and has no prerequisite.
- Files to move:
  - `backend/src/bank/{accountant.controller.ts, accountant.service.ts, accountant-charges.query.ts}` → `backend/src/bank/accountant/`
  - `backend/src/bank/dto/{accountant-charges-query.dto.ts, mark-charges.dto.ts}` → `backend/src/bank/accountant/dto/`
- Precedent for later moves:
  - Plain relative imports with the `.js` suffix; no path aliases.
  - The PR description records before and after: suites/tests (unit+e2e and integration) and coverage (statements / branches / functions / lines).
- Lazy-loading boundary: controllers and `bank-routes.module.ts` keep `import type` for lazy-side classes. Add no new value imports.
- Exploration confirmed:
  - The issue's list of files to edit is complete.
  - No jest/tsconfig/eslint/nest-cli/Dockerfile config names bank paths. Jest `collectCoverageFrom` is `src/**/*.(t|j)s`, which is recursive. Route discovery (`tests/core/support/route-discovery.ts`) scans `src/` recursively.
  - `bank-module.loader.ts` dynamically imports `./bank.module.js`, which stays at the root.
  - No docs name the moved paths.

## Steps

- [01 — Record the baseline](backend/01-record-baseline.md)
- [02 — Move the sources and fix source imports](backend/02-move-sources.md)
- [03 — Fix test imports and jest.mock paths](backend/03-fix-test-imports.md)
- [04 — Verify and record the after numbers](backend/04-verify-and-record.md)

## CI Checks
Run all commands through docker-compose, never on the host:
- `backend`: `docker-compose run --rm --no-deps ward_tests yarn typecheck` (CI job: `backend_typecheck`)
- `backend`: `docker-compose run --rm ward_tests yarn lint` (CI job: `backend_checks`)
- `backend`: `docker-compose run --rm --no-deps ward_tests yarn build` (CI job: `backend_build`)
- `backend`: `docker-compose run --rm ward_tests yarn coverage` (CI job: `backend_tests`)
- `backend`: `docker-compose run --rm ward_tests yarn test:integration` (CI job: `backend_integration`)

## Notes
- `jest.mock('…/src/bank/accountant-charges.query.js', …)` string paths are not import lines, so a typecheck will not catch them. If one is left stale, the module is not mocked and the spec silently runs the real SQL query. Update all 11 of them by hand (listed in step 03).
- `bank.module.ts` also has a re-export, `export { AccountantService } from './accountant.service.js';` (line 56). It must be updated too.
- Optional fix in passing: `tests/bank/support/in-memory-accountant-charges.query.ts:13` names `accountant.integration-spec.ts`, but the real file is `accountant-charges.integration-spec.ts`.
- Under CPU contention, local `test`/`coverage` runs can hit 5 s timeouts (seen in #261). Rerun on a quiet machine before recording numbers.
- No doc update is expected, because no doc names the moved source paths. Re-grep `docs/agents/` before closing.
- No new endpoint, auth change or input handling, so no security or cache review is needed.
