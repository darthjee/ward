# Backend Plan: Move auth device-authorization files to backend/src/auth/device-authorization

Main plan: [plan.md](plan.md)

## Overview
Two steps: move the twelve source files and twelve test files together with their import rewrites and the `.codacy.yml` paths (one commit that stays green), then update the documentation paths.

## Context
Second of the six sub-issues of Epic #298. The first one (#330, organizations) is merged and is the pattern to follow. In `src/`, `auth.module.ts` is the only file outside the concern that imports a moved file. In `tests/`, no file outside the concern does.

## Implementation Steps

### Step 1 — Move the sources and specs, rewrite their imports and update `.codacy.yml`

**Baseline first.** Before any move, run `yarn coverage` and `yarn test:integration` (commands under CI Checks) and note the suite count, test count and coverage percentages for the PR.

**Move with `git mv`** (create the target folders first; do not rename, split or merge files):

| From | To |
|---|---|
| `backend/src/auth/authorization-request*.ts` (5 files) | `backend/src/auth/device-authorization/` |
| `backend/src/auth/dto/*authorization-request.dto.ts` (3 files) | `backend/src/auth/device-authorization/dto/` |
| `backend/src/auth/events/authorization-request-*.event.ts` (4 files) | `backend/src/auth/device-authorization/events/` |
| the 11 specs and `authorization-request.service.test-support.ts` listed under "Files to Change" | `backend/tests/auth/device-authorization/` |

Do not move the tests with a bare `authorization-request*` glob: `tests/auth/authorization-request.controller.e2e-test-support.ts` stays at `tests/auth/`, because the `auth.controller.session-gate` and `auth.controller.user-status` e2e specs also use it. `src/auth/entities/` and `tests/auth/support/` stay too.

**Rewrite the imports**, keeping the `.js` extension:

| Where | Old | New |
|---|---|---|
| `auth.module.ts` | `./authorization-request-abuse-guard.service.js`, `./authorization-request.controller.js`, `./authorization-request.service.js` | `./device-authorization/…` (same file names) |
| moved sources | `../core/…` | `../../core/…` |
| moved sources | `./entities/…` | `../entities/…` |
| controller | `./auth-response.js` | `../auth-response.js` |
| service | `./dummy-digest.js` | `../dummy-digest.js` |
| service, `authorization-request-result.ts` | `./token.service.js` | `../token.service.js` |
| moved specs and test support | `../../src/auth/authorization-request…` | `../../../src/auth/device-authorization/authorization-request…` |
| moved specs and test support | `../../src/auth/entities/…`, `../../src/auth/token.service.js`, `../../src/core/…` | `../../../src/…` (same remainder) |
| `authorization-request.controller.poll.e2e-spec.ts` | `./support/error-body.js` | `../support/error-body.js` |
| the four moved e2e specs | `./authorization-request.controller.e2e-test-support.js` | `../authorization-request.controller.e2e-test-support.js` |

These do not change: imports between the moved sources, including the controller's `./dto/…` and the service's `./events/…`; the specs' `./authorization-request.service.test-support.js`; and the DTO and event files, which have no relative imports.

**Update `.codacy.yml`.** In each of the three lists (`eslint`, `eslint-8`, `eslint-9`), change the four `backend/src/auth/events/authorization-request-*.event.ts` paths to `backend/src/auth/device-authorization/events/authorization-request-*.event.ts`: twelve lines in total. Keep the three lists identical.

ESLint enforces `import/order` (alphabetized), and changing a path's depth can change its expected position. Run `yarn lint`; if it reports ordering, use `yarn lint_fix` and check that the diff touches only import lines of the moved files and `auth.module.ts`.

**Verify.** All CI Checks pass. Suite and test counts equal the baseline and coverage does not drop. With the changes staged, `git diff -M --stat origin/main` shows the 24 moves as renames.

### Step 2 — Update the documentation paths

Change only the paths of moved files:

- `auth/authorization-request….ts` becomes `auth/device-authorization/authorization-request….ts` (controller, service, abuse guard).
- `auth/dto/<name>-authorization-request.dto.ts` becomes `auth/device-authorization/dto/<name>-authorization-request.dto.ts`.

Entity paths, route URLs (`/auth/authorization-requests…`) and links to the `device-authorization.md` pages stay as they are. Then search for leftovers:

```bash
grep -rnE "auth/(authorization-request[a-z0-9.-]*\.ts|dto/[a-z]+-authorization-request|events/authorization-request)" docs/agents AGENTS.md .codacy.yml --exclude-dir=issues --exclude-dir=plans
```

The only match left should be `tests/auth/authorization-request.controller.e2e-test-support.ts` in `docs/agents/modules/auth.md`, which is correct because that file stays. Do not touch the legacy-layout note in `docs/agents/contributing.md`; the last sub-issue removes it.

## Files to Change

Moved, with imports rewritten where needed:

- `backend/src/auth/authorization-request.controller.ts`
- `backend/src/auth/authorization-request.service.ts`
- `backend/src/auth/authorization-request-abuse-guard.service.ts`
- `backend/src/auth/authorization-request-result.ts`
- `backend/src/auth/authorization-request-transition.ts`
- `backend/src/auth/dto/create-authorization-request.dto.ts`
- `backend/src/auth/dto/poll-authorization-request.dto.ts`
- `backend/src/auth/dto/authorize-authorization-request.dto.ts`
- `backend/src/auth/events/authorization-request-created.event.ts`
- `backend/src/auth/events/authorization-request-approved.event.ts`
- `backend/src/auth/events/authorization-request-denied.event.ts`
- `backend/src/auth/events/authorization-request-logged.event.ts`
- `backend/tests/auth/authorization-request.service.authorize.spec.ts`
- `backend/tests/auth/authorization-request.service.create.spec.ts`
- `backend/tests/auth/authorization-request.service.deny.spec.ts`
- `backend/tests/auth/authorization-request.service.listOpenForUser.spec.ts`
- `backend/tests/auth/authorization-request.service.poll.spec.ts`
- `backend/tests/auth/authorization-request-abuse-guard.service.spec.ts`
- `backend/tests/auth/authorization-request-transition.spec.ts`
- `backend/tests/auth/authorization-request.controller.abuse-hardening.e2e-spec.ts`
- `backend/tests/auth/authorization-request.controller.approver.e2e-spec.ts`
- `backend/tests/auth/authorization-request.controller.create.e2e-spec.ts`
- `backend/tests/auth/authorization-request.controller.poll.e2e-spec.ts`
- `backend/tests/auth/authorization-request.service.test-support.ts`

Edited in place:

- `backend/src/auth/auth.module.ts` — the three device-authorization imports
- `.codacy.yml` — the four event paths in each of the three lists
- `docs/agents/backend/routes/auth.md` — the controller and service paths in the introduction and six file-table rows (controller, service, abuse guard, three DTOs)
- `docs/agents/backend/routes/auth/device-authorization.md` — the controller path in the introduction
- `docs/agents/environment-variables.md` — the six `WARD_AUTHORIZATION_REQUEST_*` rows

## CI Checks
- `backend/`: `docker-compose run --rm ward_tests yarn coverage` (CI job: `backend_tests`)
- `backend/`: `docker-compose run --rm ward_tests yarn test:integration` (CI job: `backend_integration`)
- `backend/`: `docker-compose run --rm ward_tests yarn lint` (CI job: `backend_checks`)
- `backend/`: `docker-compose run --rm --no-deps ward_tests yarn build` (CI job: `backend_build`)
- `backend/`: `docker-compose run --rm --no-deps ward_tests yarn typecheck` (CI job: `backend_typecheck`)

## Notes
- Run everything through Docker, never on the host.
- `.codacy.yml` is a root-level file outside the backend agent's usual scope; the issue assigns the whole change to this agent, and the paths must change in the same PR as the move.
- The PR records the suite and test counts before and after, for unit/e2e and for integration, and any file that ended up somewhere other than planned.
- Rename similarity should be at least 90%. Short files, such as `authorization-request-result.ts`, may fall below that from import lines alone.
- No security, data-access or cache review is needed: routes, guards, cache classes and responses are unchanged.
