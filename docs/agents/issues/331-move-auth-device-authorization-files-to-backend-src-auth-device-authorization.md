# Issue: Move auth device-authorization files to backend/src/auth/device-authorization

## Description

Part of Epic #298 (split `backend/src/auth/` into concern sub-folders mirrored by `backend/tests/auth/<concern>/`). This is sub-issue 2 of 6: it moves the **device-authorization** concern into `backend/src/auth/device-authorization/` and its specs into `backend/tests/auth/device-authorization/`.

Pure move/refactor: no behaviour, API, route, schema, event or migration change.

**Sequencing:** The previous sub-issue, #330 (organizations), is merged, so this one is unblocked. The moves run one after another, because each one edits `auth.module.ts` and the shared test support.

**Owner:** **backend** agent.

## Problem

The device-authorization source files sit flat in `backend/src/auth/` and their specs sit flat in `backend/tests/auth/`, mixed with every other auth concern. The project convention (`docs/agents/contributing.md`) is that a module with several concerns groups its source by concern and its tests mirror that layout.

## Expected Behavior

- The files listed below live in `backend/src/auth/device-authorization/` and `backend/tests/auth/device-authorization/`, and nowhere else.
- `yarn typecheck`, `yarn lint` and `yarn build` pass.
- Suite and test counts for unit/e2e and for integration are the same before and after. The PR records both.
- Coverage percentages do not drop.

## Solution

### Source files to move

Into `backend/src/auth/device-authorization/`:

- `authorization-request.controller.ts`
- `authorization-request.service.ts`
- `authorization-request-abuse-guard.service.ts`
- `authorization-request-result.ts`
- `authorization-request-transition.ts`

Into `backend/src/auth/device-authorization/dto/` (from `backend/src/auth/dto/`):

- `create-authorization-request.dto.ts`
- `poll-authorization-request.dto.ts`
- `authorize-authorization-request.dto.ts`

Into `backend/src/auth/device-authorization/events/` (from `backend/src/auth/events/`):

- `authorization-request-created.event.ts`
- `authorization-request-approved.event.ts`
- `authorization-request-denied.event.ts`
- `authorization-request-logged.event.ts`

### Specs to move

Into `backend/tests/auth/device-authorization/`:

- `authorization-request.service.authorize.spec.ts`
- `authorization-request.service.create.spec.ts`
- `authorization-request.service.deny.spec.ts`
- `authorization-request.service.listOpenForUser.spec.ts`
- `authorization-request.service.poll.spec.ts`
- `authorization-request-abuse-guard.service.spec.ts`
- `authorization-request-transition.spec.ts`
- `authorization-request.controller.abuse-hardening.e2e-spec.ts`
- `authorization-request.controller.approver.e2e-spec.ts`
- `authorization-request.controller.create.e2e-spec.ts`
- `authorization-request.controller.poll.e2e-spec.ts`
- `authorization-request.service.test-support.ts`

### Notes for this concern

- In `src/`, the only file outside the concern that imports a moved file is `auth.module.ts` (controller, service and abuse guard).
- `entities/authorization-request.entity.ts` stays in the shared `src/auth/entities/`.
- `authorization-request.service.test-support.ts` moves too, because only these specs use it.
- `authorization-request.controller.e2e-test-support.ts` stays at `tests/auth/`: the root `auth.controller.session-gate` and `auth.controller.user-status` e2e specs also use it.
- **`.codacy.yml`** lists the four `authorization-request-*.event.ts` files by exact path, in three identical lists (`eslint`, `eslint-8`, `eslint-9`). Update all three lists to the new paths in the same PR, or Codacy reports false positives on them. Keep the three lists identical.

### Docs

Update the paths of moved files. Known today, to re-check with a search over `docs/agents/` and `AGENTS.md`:

- `docs/agents/backend/routes/auth.md`
- `docs/agents/backend/routes/auth/device-authorization.md`
- `docs/agents/environment-variables.md` (the six `WARD_AUTHORIZATION_REQUEST_*` rows)

No change expected: `docs/agents/modules/auth/device-authorization.md` and `docs/agents/modules/auth.md` only cite files that stay at the auth root (the entity and the e2e test support).

### Rules

- Use `git mv`, so every move shows up as a rename. Aim for similarity ≥ 90%; a small file may fall below that when only its import lines changed.
- Rewrite every relative import this breaks in `src/auth/**` and `tests/auth/**` (including `support/` and the `*.test-support.ts` fixtures). Keep the `.js` extension on every specifier.
- Do not rename, split or merge files. `auth.module.ts`, `auth.controller.ts`, `auth.service.ts` and the shared `entities/` stay at the auth root, so `app.module.ts` and `tests/database/integration/test-data-source.ts` do not change.
- Imports between concern folders are allowed, because auth is one module.
- If implementing this shows a clearly better owner for a file, it may move elsewhere, provided the PR records the change.

## Benefits

- The device-authorization code and its tests are each found in one folder, named like the existing docs.
- Brings auth one step closer to the project-wide "tests mirror the source" convention.
