# Backend Plan: Move auth password-recovery files to backend/src/auth/password-recovery

Main plan: [plan.md](plan.md)

## Overview
Sub-issue 5 of 6 of Epic #298. Five source files and four specs move with `git mv`; everything else is import rewriting plus path updates in `.codacy.yml` and the docs.

## Context
Same shape as the merged account move (#333, PR #339). `auth.module.ts`, `auth.controller.ts`, `auth.service.ts`, `entities/`, `events/user-registered.event.ts`, `auth.service.recovery.spec.ts`, `tests/auth/support/` and the root `*.test-support.ts` fixtures all stay where they are. No file is renamed, split or merged.

## Implementation Steps

### Step 1 — Move the source files and specs
Before changing anything, record the baseline: suite and test counts and coverage percentages from `yarn coverage`, and suite and test counts from `yarn test:integration`. Use `--maxWorkers=4` for the coverage run both before and after if the default run is flaky.

Move with `git mv`, all in one commit so the tree type-checks at that commit:

| From | To |
|---|---|
| `backend/src/auth/password-reset.service.ts` | `backend/src/auth/password-recovery/` |
| `backend/src/auth/dto/{recover,reset-password}.dto.ts` | `backend/src/auth/password-recovery/dto/` |
| `backend/src/auth/events/password-recovery-requested.{event,listener}.ts` | `backend/src/auth/password-recovery/events/` |
| `backend/tests/auth/password-reset.service{,.recover}.spec.ts` | `backend/tests/auth/password-recovery/` |
| `backend/tests/auth/password-recovery-requested.listener.spec.ts` | `backend/tests/auth/password-recovery/` |
| `backend/tests/auth/auth.controller.recovery.e2e-spec.ts` | `backend/tests/auth/password-recovery/` |

Rewrite the relative imports, keeping the `.js` extension:

- `password-reset.service.ts`: `./entities/` becomes `../entities/` and `../core/` becomes `../../core/`. Its `./dto/` and `./events/` imports do not change.
- The listener: `../../core/` and `../../mail/` gain one level (`../../../`). Its import of the sibling event does not change. The event and the two DTOs have no relative imports.
- Moved specs: `../../src/` becomes `../../../src/`, with the new `password-recovery/` segment for the moved service and listener. `./support/`, `./repo-mock.test-support.js` and `./auth.controller.e2e-test-support.js` become `../...`.
- Importers that stay: `auth.module.ts`, `auth.controller.ts`, `auth.service.ts`, `admin/admin.service.ts` and the three `tests/auth/support/` setup files listed below.

`import/order` sorts alphabetically, so some imports also have to change position. Run `yarn lint_fix`, then check that its diff touches only import lines.

### Step 2 — Update `.codacy.yml` and the docs, then verify
In `.codacy.yml`, change `backend/src/auth/events/password-recovery-requested.event.ts` to `backend/src/auth/password-recovery/events/password-recovery-requested.event.ts` in all three lists (`eslint`, `eslint-8`, `eslint-9`). Keep the lists identical, and do not add the listener.

Update the docs listed below. In `admin-and-events.md` the paths are relative to the auth module, so they become `password-recovery/events/...`; `events/user-registered.event.ts` stays as it is.

Then verify:

- Search the repo, excluding `docs/agents/issues/` and `docs/agents/plans/`, for `auth/password-reset.service`, `auth/events/password-recovery` and `events/password-recovery-requested`. Only new-path references may remain (the unchanged `./events/` import inside the moved service is correct).
- `git diff -M --stat origin/main` shows the nine moves as renames.
- Run every command under "CI Checks". Counts must equal the baseline and coverage must not drop. Put both sets of numbers in the PR description.

## Files to Change
- The nine moved files in the Step 1 table — new location, relative imports
- `backend/src/auth/auth.module.ts` — service and listener imports
- `backend/src/auth/auth.controller.ts` — both DTO imports
- `backend/src/auth/auth.service.ts` — service and both DTO imports
- `backend/src/auth/admin/admin.service.ts` — service import (`../password-recovery/password-reset.service.js`)
- `backend/tests/auth/support/password-reset-service-setup.ts` — service import
- `backend/tests/auth/support/auth-service-setup.ts` — service import
- `backend/tests/auth/support/admin-service-setup.ts` — service import
- `.codacy.yml` — event path in three lists
- `docs/agents/backend/routes/auth.md` — `auth/password-reset.service.ts` row in "Source files"
- `docs/agents/modules/auth/admin-and-events.md` — event and listener paths
- `docs/agents/modules/mail.md` — two listener paths
- `docs/agents/environment-variables.md` — `FRONTEND_BASE_URL` row

## CI Checks
Run from the repo root, never on the host:

- `backend`: `docker-compose run --rm ward_tests yarn coverage` (CI job: `backend_tests`)
- `backend`: `docker-compose run --rm ward_tests yarn test:integration` (CI job: `backend_integration`)
- `backend`: `docker-compose run --rm ward_tests yarn lint` (CI job: `backend_checks`)
- `backend`: `docker-compose run --rm ward_tests yarn build` (CI job: `backend_build`)
- `backend`: `docker-compose run --rm ward_tests yarn typecheck` (CI job: `backend_typecheck`)

## Notes
- `.codacy.yml` and `docs/agents/` are outside the backend agent's usual folder. The issue assigns the whole change to `backend`, so it edits them here.
- After this, the root `events/` holds only `user-registered.event.ts`, and the root `dto/` holds the login, register, refresh-token and user-field-changes DTOs. Both folders stay.
- No endpoint, guard or input-validation change, so no security, data-access or cache review is needed.
