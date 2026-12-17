# Backend Plan: Move auth account files to backend/src/auth/account

Main plan: [plan.md](plan.md)

## Overview
Move the account concern of the auth module into its own sub-folder, mirrored by the tests,
following the same pattern used in #330, #331 and #332. Pure move: only file locations and
relative import specifiers change.

## Context
- Follows #332 (admin move, merged). Each move edits `auth.module.ts` and shared test support,
  so they run sequentially.
- `auth.module.ts`, `auth.controller.ts`, `auth.service.ts` and `entities/` stay at the auth
  root, so `app.module.ts` and `tests/database/integration/test-data-source.ts` do not change.
- Shared files stay at the auth root: `dto/user-field-changes.dto.ts`, `user-update.service.ts`,
  `user-locale.ts`, `assert-any-field-present.ts`. `tests/auth/support/account-service-setup.ts`
  and `tests/auth/auth.controller.e2e-test-support.ts` stay where they are.
- `src/bank/accounts/account.service.ts` is an unrelated file with the same name: do not touch.
- `src/auth/entities/account-edit-lockout.entity.ts` stays in `entities/`, consistent with
  earlier moves that left their entities in the shared folder.

## Steps

- [01 — Record baseline counts and coverage](backend/01-record-baseline.md)
- [02 — Move account source files](backend/02-move-source-files.md)
- [03 — Move account specs](backend/03-move-specs.md)
- [04 — Update docs paths and verify](backend/04-update-docs-and-verify.md)

## CI Checks
Run through docker-compose only (never on the host):
- `backend`: `docker-compose run --rm ward_tests yarn coverage` (CI job: `backend_tests`)
- `backend`: `docker-compose run --rm ward_tests yarn lint` (CI job: `backend_checks`)
- `backend`: `docker-compose run --rm ward_tests yarn build` (CI job: `backend_build`)
- `backend`: `docker-compose run --rm ward_tests yarn typecheck` (CI job: `backend_typecheck`)
- `backend`: `docker-compose run --rm ward_tests yarn test:integration` (CI job: `backend_integration`)

## Notes
- Use `git mv` for every move so each shows up as a rename (aim for similarity >= 90%; small
  files may fall below that when only imports changed).
- Keep the `.js` extension on every import specifier.
- None of the moved specs use `jest.mock` with relative paths, and `.codacy.yml`, jest config,
  tsconfig and eslint config reference none of the moved files.
- Under load the coverage run has shown timeout flakes (#331); rerun before concluding counts
  changed.
- The PR must record unit/e2e and integration suite/test counts before and after, plus coverage.
