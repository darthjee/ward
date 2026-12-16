# Issue: Move auth organizations files to backend/src/auth/organizations

## Description

Part of Epic #298 (split `backend/src/auth/` into concern sub-folders mirrored by `backend/tests/auth/<concern>/`). This is sub-issue 1 of 6: it moves the **organizations** concern into `backend/src/auth/organizations/` and its specs into `backend/tests/auth/organizations/`.

Pure move/refactor: no behaviour, API, route, schema, event or migration change.

**Sequencing:** This is the first of the six, so nothing blocks it. The moves run one after another, because each one edits `auth.module.ts` and the shared test support.

**Owner:** **backend** agent.

## Problem

The organizations source files sit flat in `backend/src/auth/` and their specs sit flat in `backend/tests/auth/`, mixed with every other auth concern. The project convention (`docs/agents/contributing.md`) is that a module with several concerns groups its source by concern and its tests mirror that layout.

## Expected Behavior

- The files listed below live in `backend/src/auth/organizations/` and `backend/tests/auth/organizations/`, and nowhere else.
- `yarn typecheck`, `yarn lint` and `yarn build` pass.
- Suite and test counts for unit/e2e and for integration are the same before and after. The PR records both.
- Coverage percentages do not drop.

## Solution

### Source files to move

Into `backend/src/auth/organizations/`:

- `organization.controller.ts`
- `organization.service.ts`
- `organization-response.ts`
- `organization-invalidation.ts`

Into `backend/src/auth/organizations/dto/` (from `backend/src/auth/dto/`):

- `organization-name.dto.ts`

### Specs to move

Into `backend/tests/auth/organizations/`:

- `organization.service.spec.ts`
- `organization-response.spec.ts`
- `organization-invalidation.spec.ts`
- `organization-name.dto.spec.ts`
- `organization.controller.create.e2e-spec.ts`
- `organization.controller.not-found.e2e-spec.ts`
- `organization.controller.read.e2e-spec.ts`
- `organization.controller.rename.e2e-spec.ts`

### Notes for this concern

- `organization.controller.e2e-test-support.ts` stays at `tests/auth/`: the root `owner-scoped.e2e-spec.ts` also uses it.
- `owner-scoped.e2e-spec.ts` and `owner-scoped.e2e-test-support.ts` stay at the root (cross-concern).

### Import rewrites

Outside the moved files, only two source lines change: the `OrganizationController` and `OrganizationService` imports in `backend/src/auth/auth.module.ts`. No other module imports these files, and `tests/auth/support/` does not either.

Inside the moved files:

- Source: `../core/…` becomes `../../core/…`, and `./entities/…` becomes `../entities/…`. The imports between the organization files, and `./dto/organization-name.dto.js`, do not change, because those files move together.
- DTO: `../../core/…` becomes `../../../core/…`, in both the `import` and the `export … from` re-export of `string-validators.js`.
- Specs: `../../src/…` becomes `../../../src/…`, plus the new `organizations/` segment for the moved source files. `./support/…` and `./organization.controller.e2e-test-support.js` become `../…`.

### Docs

Update the paths of moved files. These are all the references found today; re-check with a search over `docs/agents/` and `AGENTS.md`:

- `docs/agents/backend/routes/auth.md`: the `OrganizationController` introduction and four rows of the file table (controller, service, response, DTO).
- `docs/agents/backend/routes/auth/organizations.md`: `organization.service.ts`.
- `docs/agents/modules/auth/routes.md`: `organization.controller.ts`.
- `docs/agents/architecture/caching.md`: the organization invalidation path in the `InvalidatesPaths` row.

Leave the legacy-layout note in `docs/agents/contributing.md` alone: the last sub-issue (sessions) removes it, once the whole split is true.

### Edge cases

- The DTO spec goes directly in `tests/auth/organizations/`, not in a `dto/` sub-folder, as the Bank specs do.
- `.codacy.yml` needs no change: it lists none of these files.
- Runtime, routes, cache invalidation, access checks and memory are unaffected. `AuthModule` is always loaded, so there is no lazy-loading boundary to keep.

### Rules

- Use `git mv`, so every move shows up as a rename. Aim for similarity ≥ 90%; a small file may fall below that when only its import lines changed.
- Rewrite every relative import this breaks in `src/auth/**` and `tests/auth/**` (including `support/` and the `*.test-support.ts` fixtures). Keep the `.js` extension on every specifier.
- Do not rename, split or merge files. `auth.module.ts`, `auth.controller.ts`, `auth.service.ts` and the shared `entities/` stay at the auth root, so `app.module.ts` and `tests/database/integration/test-data-source.ts` do not change.
- Imports between concern folders are allowed, because auth is one module.
- If implementing this shows a clearly better owner for a file, it may move elsewhere, provided the PR records the change.

## Benefits

- The organizations code and its tests are each found in one folder, named like the existing docs.
- Brings auth one step closer to the project-wide "tests mirror the source" convention.
