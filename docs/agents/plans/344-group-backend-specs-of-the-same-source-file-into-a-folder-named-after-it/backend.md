# Backend Plan: Group backend specs of the same source file into a folder named after it

Main plan: [plan.md](plan.md)

## Overview
Apply the convention introduced by #300 (`tests/mail/mail.service/`) to `auth` and `bank`: a source file with two or more specs gets a folder `backend/tests/<module>/[<concern>/]<file>/`, named like the source file without `.ts`.

## Context
- The issue's list was checked against the tree on this branch: 19 folders / 65 specs matched by name, plus 5 folders / 10 specs pairing a `*.query` unit spec with its integration spec.
- Jest (`tests/**/*.{spec,e2e-spec}.ts`, `tests/**/*.integration-spec.ts`), ESLint (`**/*.spec.ts`, ...) and TypeScript (`tests/**/*.ts`) all use recursive globs, so no configuration changes.
- Spec file names do not change; specs listed under "Specs that stay where they are" in the issue are not touched.

### Path rewrite rule
Every moved spec goes exactly one level deeper, so every relative specifier gains one level, in `import`/`export ... from`, `jest.mock(...)` and `jest.requireActual(...)`:

- `'../<rest>'` becomes `'../../<rest>'` (apply this one first)
- `'./<rest>'` becomes `'../<rest>'`

The only exception is the shared helper, which itself moves (see step 01).

## Steps

- [01 — Record the baseline and move the auth specs](backend/01-move-auth-specs.md)
- [02 — Move the bank specs](backend/02-move-bank-specs.md)
- [03 — Update the documentation](backend/03-update-documentation.md)
- [04 — Verify the move](backend/04-verify.md)

## CI Checks
Run from the repository root, through docker-compose only:

- `backend`: `docker-compose run --rm ward_tests yarn coverage` (CI job: `backend_tests`)
- `backend`: `docker-compose run --rm ward_tests yarn test:integration` (CI job: `backend_integration`)
- `backend`: `docker-compose run --rm ward_tests yarn lint` (CI job: `backend_checks`)
- `backend`: `docker-compose run --rm ward_tests yarn typecheck` (CI job: `backend_typecheck`)
- `backend`: `docker-compose run --rm ward_tests yarn build` (CI job: `backend_build`)

## Notes
- Step 03 edits `docs/agents/`, which is the architect's scope; the architect may do it directly. It must ship in the same pull request.
- The typecheck does not cover `jest.mock` / `jest.requireActual` strings. Only three moved files have them: `schedule-fields.e2e-spec.ts`, `transfer-locks.e2e-spec.ts` and `transfer-locks.delete.e2e-spec.ts`.
- Do not create folders for `core`, and do not move any helper other than `authorization-request.service.test-support.ts`.
- If the tree changed since planning (new specs merged), reapply the issue's matching rule before moving.
- No security, data-access or cache review is needed: no production code changes.
