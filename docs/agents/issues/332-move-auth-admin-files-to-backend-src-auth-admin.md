# Issue: Move auth admin files to backend/src/auth/admin

## Description

Part of Epic #298 (split `backend/src/auth/` into concern sub-folders mirrored by `backend/tests/auth/<concern>/`). This is sub-issue 3 of 6: it moves the **admin** concern into `backend/src/auth/admin/` and its specs into `backend/tests/auth/admin/`.

Pure move/refactor: no behaviour, API, route, schema, event or migration change.

**Sequencing:** The moves run one after another, because each one edits `auth.module.ts` and the shared test support. The previous one, #331 (device-authorization), is merged, so this issue is unblocked. It blocks #333 (account).

**Owner:** **backend** agent.

## Problem

The admin source files sit flat in `backend/src/auth/` and their specs sit flat in `backend/tests/auth/`, mixed with every other auth concern. The project convention (`docs/agents/contributing.md`) is that a module with several concerns groups its source by concern and its tests mirror that layout.

## Expected Behavior

- The files listed below live in `backend/src/auth/admin/` and `backend/tests/auth/admin/`, and nowhere else.
- `yarn typecheck`, `yarn lint` and `yarn build` pass.
- Suite and test counts for unit/e2e and for integration are the same before and after. The PR records both.
- Coverage percentages do not drop.

## Solution

### Source files to move

Into `backend/src/auth/admin/`:

- `admin.controller.ts`
- `admin.service.ts`

Into `backend/src/auth/admin/dto/` (from `backend/src/auth/dto/`):

- `admin-update-user.dto.ts`
- `search-users.dto.ts`

### Specs to move

Into `backend/tests/auth/admin/`:

- `admin.service.spec.ts`
- `admin.service.edit.spec.ts`
- `admin.service.recovery.spec.ts`
- `admin.controller.e2e-spec.ts`
- `admin.controller.review.e2e-spec.ts`
- `admin.controller.review.approve.e2e-spec.ts`
- `admin.controller.review.deny.e2e-spec.ts`

### Notes for this concern

- `dto/user-field-changes.dto.ts`, `user-update.service.ts` and `assert-any-field-present.ts` stay at the auth root: the account concern uses them too.
- `tests/auth/support/admin-service-setup.ts` and `tests/auth/support/admin-review-e2e.ts` stay in `tests/auth/support/`, although only admin specs use them: splitting `support/` is out of scope for the Epic. Only the `AdminService` import in `admin-service-setup.ts` changes.
- `auth.controller.e2e-test-support.ts` stays at the `tests/auth/` root, because other concerns use it.
- Outside the moved files, the only importers of the moved sources are `auth.module.ts` and `admin-service-setup.ts`.
- No events move, so `.codacy.yml` does not change.
- `src/core/auth/admin.guard.ts` and `admin-only.decorator.ts` belong to `core` and are not touched.

### Docs

Update the paths of moved files. Known today, to re-check with a search over `docs/agents/` and `AGENTS.md`:

- `docs/agents/backend/routes/admin.md` (the intro and the table of files, including both DTOs)
- `docs/agents/modules/auth.md` (the three admin spec paths in `## Testing`: `admin.controller.review.e2e-spec.ts`, `admin.service.spec.ts`, `admin.controller.e2e-spec.ts`)

`docs/agents/modules/auth/admin-and-events.md` only cites `core/auth/` paths, which do not move, so it needs no change.

### Rules

- Use `git mv`, so every move shows up as a rename. Aim for similarity ≥ 90%; a small file may fall below that when only its import lines changed.
- Rewrite every relative import this breaks in `src/auth/**` and `tests/auth/**` (including `support/` and the `*.test-support.ts` fixtures). Keep the `.js` extension on every specifier.
- Do not rename, split or merge files. `auth.module.ts`, `auth.controller.ts`, `auth.service.ts` and the shared `entities/` stay at the auth root, so `app.module.ts` and `tests/database/integration/test-data-source.ts` do not change.
- Imports between concern folders are allowed, because auth is one module.
- If implementing this shows a clearly better owner for a file, it may move elsewhere, provided the PR records the change.

## Benefits

- The admin code and its tests are each found in one folder, named like the existing docs.
- Brings auth one step closer to the project-wide "tests mirror the source" convention.
