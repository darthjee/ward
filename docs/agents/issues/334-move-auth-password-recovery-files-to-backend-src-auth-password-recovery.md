# Issue: Move auth password-recovery files to backend/src/auth/password-recovery

## Description

Part of Epic #298 (split `backend/src/auth/` into concern sub-folders mirrored by `backend/tests/auth/<concern>/`). This is sub-issue 5 of 6: it moves the **password-recovery** concern into `backend/src/auth/password-recovery/` and its specs into `backend/tests/auth/password-recovery/`.

Pure move/refactor: no behaviour, API, route, schema, event or migration change.

**Sequencing:** unblocked. The previous sub-issue, #333 (account), is merged in #339. The `sessions/` move comes after this one, because each move edits `auth.module.ts` and the shared test support.

**Owner:** **backend** agent.

## Problem

The password-recovery source files sit flat in `backend/src/auth/` and their specs sit flat in `backend/tests/auth/`, mixed with every other auth concern. The project convention (`docs/agents/contributing.md`) is that a module with several concerns groups its source by concern and its tests mirror that layout.

## Expected Behavior

- The files listed below live in `backend/src/auth/password-recovery/` and `backend/tests/auth/password-recovery/`, and nowhere else.
- `yarn typecheck`, `yarn lint` and `yarn build` pass.
- Suite and test counts for unit/e2e and for integration are the same before and after. The PR records both. If the default parallel run is flaky (killed workers, 5000 ms timeouts, as seen in #339), use `--maxWorkers=4` for both runs.
- Coverage percentages do not drop.

## Solution

### Source files to move

Into `backend/src/auth/password-recovery/`:

- `password-reset.service.ts`

Into `backend/src/auth/password-recovery/dto/` (from `backend/src/auth/dto/`):

- `recover.dto.ts`
- `reset-password.dto.ts`

Into `backend/src/auth/password-recovery/events/` (from `backend/src/auth/events/`):

- `password-recovery-requested.event.ts`
- `password-recovery-requested.listener.ts`

### Specs to move

Into `backend/tests/auth/password-recovery/`:

- `password-reset.service.spec.ts`
- `password-reset.service.recover.spec.ts`
- `password-recovery-requested.listener.spec.ts`
- `auth.controller.recovery.e2e-spec.ts`

### Notes for this concern

- `auth.controller.recovery.e2e-spec.ts` moves here because it drives the recovery routes, even though `auth.controller.ts` stays at the root. `auth.service.recovery.spec.ts` stays at the root: it is a unit spec of the root `auth.service.ts`.
- `events/user-registered.event.ts` stays in the root `events/`: the root `auth.service.ts` publishes it.
- **`.codacy.yml`** lists `password-recovery-requested.event.ts` by exact path, in three identical lists (`eslint`, `eslint-8`, `eslint-9`). Update all three lists to the new path in the same PR, or Codacy reports false positives on it. Keep the three lists identical, and do not exclude the listener.

### Importers to update

Files that stay where they are but import a moved file:

- `backend/src/auth/auth.module.ts` (service, listener)
- `backend/src/auth/auth.controller.ts` (both DTOs)
- `backend/src/auth/auth.service.ts` (service, both DTOs)
- `backend/src/auth/admin/admin.service.ts` (service)
- `backend/tests/auth/support/password-reset-service-setup.ts`, `auth-service-setup.ts` and `admin-service-setup.ts` (service)

`tests/auth/support/` stays whole at the auth test root, including `password-reset-service-setup.ts`: splitting it is out of scope for the Epic. `entities/password-reset-token.entity.ts` also stays in the shared `entities/`.

### Docs

Update the paths of moved files (re-check with a search over `docs/agents/` and `AGENTS.md`):

- `docs/agents/backend/routes/auth.md`: the `auth/password-reset.service.ts` row in "Source files"
- `docs/agents/modules/auth/admin-and-events.md`: the event and listener paths. The `events/user-registered.event.ts` path there does not change.
- `docs/agents/modules/mail.md`: two mentions of the listener
- `docs/agents/environment-variables.md`: the `FRONTEND_BASE_URL` row

`docs/agents/backend/routes/auth/password-recovery.md` only mentions `auth/auth.controller.ts`, so it needs no change.

### Rules

- Use `git mv`, so every move shows up as a rename. Aim for similarity ≥ 90%; a small file may fall below that when only its import lines changed.
- Rewrite every relative import this breaks in `src/auth/**` and `tests/auth/**` (including `support/` and the `*.test-support.ts` fixtures). Keep the `.js` extension on every specifier.
- Do not rename, split or merge files. `auth.module.ts`, `auth.controller.ts`, `auth.service.ts` and the shared `entities/` stay at the auth root, so `app.module.ts` and `tests/database/integration/test-data-source.ts` do not change.
- Imports between concern folders are allowed, because auth is one module.
- If implementing this shows a clearly better owner for a file, it may move elsewhere, provided the PR records the change.

## Benefits

- The password-recovery code and its tests are each found in one folder, named like the existing docs.
- Brings auth one step closer to the project-wide "tests mirror the source" convention.
