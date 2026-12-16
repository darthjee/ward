# Backend Plan: Move auth organizations files to backend/src/auth/organizations

Main plan: [plan.md](plan.md)

## Overview
Two steps: move the five source files and eight specs together with their import rewrites (one commit that stays green), then update the documentation paths.

## Context
First of the six sub-issues of Epic #298; nothing blocks it. `AuthModule` is always loaded, so there is no lazy-loading boundary to keep. `auth.module.ts` is the only file outside the moved ones that imports them.

## Implementation Steps

### Step 1 — Move the sources and specs and rewrite their imports

**Baseline first.** Before any move, run `yarn coverage` and `yarn test:integration` (commands under CI Checks) and note the suite count, test count and coverage percentages for the PR.

**Move with `git mv`** (create the target folders first; do not rename, split or merge files):

| From | To |
|---|---|
| `backend/src/auth/organization.controller.ts`, `organization.service.ts`, `organization-response.ts`, `organization-invalidation.ts` | `backend/src/auth/organizations/` |
| `backend/src/auth/dto/organization-name.dto.ts` | `backend/src/auth/organizations/dto/` |
| the eight specs listed under "Files to Change" | `backend/tests/auth/organizations/` (the DTO spec too: no `dto/` sub-folder) |

These stay where they are: `src/auth/entities/`, `tests/auth/organization.controller.e2e-test-support.ts`, `tests/auth/owner-scoped.e2e-spec.ts`, `tests/auth/owner-scoped.e2e-test-support.ts` and `tests/auth/support/`.

**Rewrite the imports**, keeping the `.js` extension:

| Where | Old | New |
|---|---|---|
| `auth.module.ts` | `./organization.controller.js`, `./organization.service.js` | `./organizations/organization.controller.js`, `./organizations/organization.service.js` |
| moved sources | `../core/…` | `../../core/…` |
| moved sources | `./entities/…` | `../entities/…` |
| moved DTO (the `import` and the `export … from`) | `../../core/…` | `../../../core/…` |
| moved specs | `../../src/auth/organization…` | `../../../src/auth/organizations/organization…` |
| `organization-name.dto.spec.ts` | `../../src/auth/dto/organization-name.dto.js` | `../../../src/auth/organizations/dto/organization-name.dto.js` |
| moved specs | `../../src/auth/entities/…`, `../../src/core/…` | `../../../src/auth/entities/…`, `../../../src/core/…` |
| moved specs | `./support/…` | `../support/…` |
| moved e2e specs | `./organization.controller.e2e-test-support.js` | `../organization.controller.e2e-test-support.js` |

Imports between the moved sources, and the controller's `./dto/organization-name.dto.js`, do not change.

ESLint enforces `import/order` (alphabetized), and changing a path's depth can change its expected position. Run `yarn lint`; if it reports ordering, use `yarn lint_fix` and check that the diff touches only import lines of the moved files and `auth.module.ts`.

**Verify.** All CI Checks pass. Suite and test counts equal the baseline and coverage does not drop. `git diff -M --stat origin/main` shows the 13 moves as renames.

### Step 2 — Update the documentation paths

Change only the paths of moved files:

- `auth/organization.controller.ts` becomes `auth/organizations/organization.controller.ts`, and likewise for the service, response and invalidation files.
- `auth/dto/organization-name.dto.ts` becomes `auth/organizations/dto/organization-name.dto.ts`.

Entity paths and links to the `organizations.md` pages stay as they are. Then search `docs/agents/` (excluding `issues/` and `plans/`) and `AGENTS.md` for `auth/organization[.-]` and `auth/dto/organization-name`: no match should remain. Do not touch the legacy-layout note in `docs/agents/contributing.md`; the last sub-issue removes it.

## Files to Change

Moved, with imports rewritten where needed:

- `backend/src/auth/organization.controller.ts`
- `backend/src/auth/organization.service.ts`
- `backend/src/auth/organization-response.ts`
- `backend/src/auth/organization-invalidation.ts`
- `backend/src/auth/dto/organization-name.dto.ts`
- `backend/tests/auth/organization.service.spec.ts`
- `backend/tests/auth/organization-response.spec.ts`
- `backend/tests/auth/organization-invalidation.spec.ts`
- `backend/tests/auth/organization-name.dto.spec.ts`
- `backend/tests/auth/organization.controller.create.e2e-spec.ts`
- `backend/tests/auth/organization.controller.not-found.e2e-spec.ts`
- `backend/tests/auth/organization.controller.read.e2e-spec.ts`
- `backend/tests/auth/organization.controller.rename.e2e-spec.ts`

Edited in place:

- `backend/src/auth/auth.module.ts` — the two organization imports
- `docs/agents/backend/routes/auth.md` — the `OrganizationController` introduction and four file-table rows (controller, service, response, DTO)
- `docs/agents/backend/routes/auth/organizations.md` — the service path in the introduction
- `docs/agents/modules/auth/routes.md` — the controller path under "Organization routes"
- `docs/agents/architecture/caching.md` — the invalidation path in the `InvalidatesPaths` row

## CI Checks
- `backend/`: `docker-compose run --rm ward_tests yarn coverage` (CI job: `backend_tests`)
- `backend/`: `docker-compose run --rm ward_tests yarn test:integration` (CI job: `backend_integration`)
- `backend/`: `docker-compose run --rm ward_tests yarn lint` (CI job: `backend_checks`)
- `backend/`: `docker-compose run --rm --no-deps ward_tests yarn build` (CI job: `backend_build`)
- `backend/`: `docker-compose run --rm --no-deps ward_tests yarn typecheck` (CI job: `backend_typecheck`)

## Notes
- Run everything through Docker, never on the host.
- The PR records the suite and test counts before and after, for unit/e2e and for integration, and any file that ended up somewhere other than planned.
- Rename similarity should be at least 90%. Short files, such as the DTO, may fall below that from import lines alone.
- Jest finds specs with `tests/**`, and `.codacy.yml` lists none of these files, so no configuration changes.
- No security, data-access or cache review is needed: routes, guards, cache classes and invalidated paths are unchanged.
