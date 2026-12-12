# Plan: Move health tests to backend/tests and add shared tooling for the new layout

Main plan: [plan.md](plan.md)

## Overview
This plan sets up the transitional two-location test layout (`backend/src/**/tests/` and `backend/tests/**`) across Jest, TypeScript and ESLint, then moves the `health` specs into `backend/tests/health/`. Modules #255–#259 will then migrate with pure file moves, and #260 removes the transitional handling.

## Context
- Jest uses `rootDir: 'src'` today. `tsconfig.json` uses `rootDir: ./src` and `include: ["src/**/*.ts"]`. Lint runs `eslint src`. A spec under `backend/tests/` would therefore silently not run, not type-check and not lint.
- `nest-cli.json` builds with `tsconfig.build.json`, which only `extends ./tsconfig.json` and excludes specs and `src/**/tests/**`. If `tsconfig.json` widens `rootDir` and the build config doesn't pin it back, the build emits `dist/src/main.js`. That breaks `server`, `migration:run:prod` (`dist/database/data-source.js`), `bin/server.sh` (`node dist/main.js`), `dockerfiles/base/Dockerfile`, and the `dist/**` globs in `src/database/data-source.ts`.
- CircleCI (`backend_tests`, `backend_integration`, `backend_checks`, `backend_typecheck`, `backend_build`) only calls the `package.json` scripts and uploads `coverage/lcov.info` relative to the backend root. No CI change is needed as long as coverage still lands in `backend/coverage/lcov.info`.
- The production Dockerfile only scrubs `src/**/tests`, so `backend/tests/` will ship in the image as dead `.ts` weight. That is harmless, and the issue defers it to #260. No infra change in this issue.

## Steps

- [01 — Capture baseline and update Jest config](backend/01-jest-config.md)
- [02 — Widen tsconfig and pin the build config](backend/02-tsconfig.md)
- [03 — Lint the tests folder](backend/03-eslint-scripts.md)
- [04 — Move the health specs](backend/04-move-health-specs.md)
- [05 — Transitional spec-location rule in agent instructions](backend/05-agent-instructions.md)

## CI Checks
Run everything through docker-compose (never on the host). Build `docker-compose build base_build` first if the `darthjee/ward` image is missing.
- `backend`: `docker-compose run --rm ward_tests yarn coverage` (CI job: `backend_tests`)
- `backend`: `docker-compose run --rm ward_tests yarn test:integration` (CI job: `backend_integration`)
- `backend`: `docker-compose run --rm ward_tests yarn lint` (CI job: `backend_checks`)
- `backend`: `docker-compose run --rm ward_tests yarn typecheck` (CI job: `backend_typecheck`)
- `backend`: `docker-compose run --rm ward_tests yarn build` then `docker-compose run --rm ward_tests ls dist` (CI job: `backend_build`). `dist/main.js` must exist, and `dist/src` and `dist/tests` must not.

## Notes
- **Acceptance baseline:** record the suite and test counts from `yarn test` and `yarn test:integration`, plus the `yarn coverage` percentages, **before** any change (step 01). Compare them after step 04. The counts must match, the percentages must be unchanged, and no `tests/` file may appear in the coverage report.
- `roots: ['src', 'tests']` matters. Without it, `rootDir: '.'` makes Jest crawl `dist/`, `coverage/` and `node_modules/`, and it could pick up stale files.
- `tsconfig.build.json`'s `exclude` replaces the inherited one rather than merging with it. Keep its full list when adding `include`/`rootDir`.
- Specs that use `__dirname` (`src/core/tests/support/route-discovery.ts`, the mail template specs, the migrations-registry integration spec) stay in `src/` here and are unaffected. They become relevant in #255–#259.
- Step 05 edits `.claude/agents/backend.md`, which lives outside `backend/`. The issue assigns it to the backend agent, and architect, as fallback owner of that file, accepts that.
- Out of scope (deferred to #260): adding `rm -rf tests` to `dockerfiles/production_ward/Dockerfile`, dropping the `src/**/tests/**` exclude, and rewriting the docs that mention `src/<module>/tests` (`docs/agents/architecture/backend.md`, `caching.md`, `modular-pattern.md`, `modules/*.md`, `environment-variables.md`). A `.dockerignore` for `backend/` is a possible separate infra follow-up.
