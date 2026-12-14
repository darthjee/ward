# Plan: Clean up after moving backend tests: transitional config, production Dockerfile and docs

Issue: [260-clean-up-after-moving-backend-tests-transitional-config-production-dockerfile-and-docs.md](../../issues/260-clean-up-after-moving-backend-tests-transitional-config-production-dockerfile-and-docs.md)

## Overview

Every module's specs now live under `backend/tests/<module>/`, and `backend/src/` holds no
spec file and no `tests/` folder (both confirmed with `find`). This plan removes what is left
of the transitional layout. Jest discovers specs only under `backend/tests/` but still reports
coverage on all of `src/`. `tsconfig.build.json` drops dead excludes. The production image
stops shipping `backend/tests/`. The docs and agent instructions describe the final layout.

## Agents involved

- [backend](backend.md): Jest configs and `tsconfig.build.json`
- [infra](infra.md): production Dockerfile
- [architect](architect.md): docs and agent instructions. The issue names the architect as
  the owner. It runs last so the docs describe the final config.

## Shared contracts

- **Spec discovery (backend → docs):**
  - `backend/jest.config.mjs` keeps `roots: ['src', 'tests']`.
  - `testRegex` is replaced by `testMatch: ['<rootDir>/tests/**/*.{spec,e2e-spec}.ts']`.
  - `backend/jest.integration.config.mjs` sets
    `testMatch: ['<rootDir>/tests/**/*.integration-spec.ts']` and has no `testRegex`. Jest
    rejects a config that has both.
- **Coverage (backend):** `collectCoverageFrom` keeps `src/**/*.(t|j)s` and the `main.ts`,
  `app.module.ts`, `mail/mail.module.ts` and `database/**` excludes. Only the three
  `!src/**/*{spec,e2e-spec,integration-spec}.ts` excludes go. The coverage file list and
  percentages stay the same.
- **Build input (backend → infra):**
  - `tsconfig.build.json` keeps `rootDir: ./src` and `include: ["src/**/*.ts"]`, with
    `exclude: ["node_modules", "dist"]`.
  - `nest build` never reads `backend/tests/`, so the production builder can delete `tests/`
    before or after `yarn build`.
- **Production image (infra → docs):** the builder stage deletes the app's `tests/` folder,
  and the final image contains no `tests/` folder and no spec file.
