## Description

Part of Epic #298 (split `backend/src/auth/` into concern sub-folders mirrored by `backend/tests/auth/<concern>/`). This is sub-issue 4 of 6: it moves the **account** concern into `backend/src/auth/account/` and its specs into `backend/tests/auth/account/`.

Pure move/refactor: no behaviour, API, route, schema, event or migration change.

**Sequencing:** Follows the previous sub-issue, #332 "Move auth admin files to backend/src/auth/admin" (merged). The moves run one after another, because each one edits `auth.module.ts` and the shared test support.

**Owner:** **backend** agent.

## Problem

The account source files sit flat in `backend/src/auth/` and their specs sit flat in `backend/tests/auth/`, mixed with every other auth concern. The project convention (`docs/agents/contributing.md`) is that a module with several concerns groups its source by concern and its tests mirror that layout.

## Expected Behavior

- The files listed below live in `backend/src/auth/account/` and `backend/tests/auth/account/`, and nowhere else.
- `yarn typecheck`, `yarn lint` and `yarn build` pass.
- Suite and test counts for unit/e2e and for integration are the same before and after. The PR records both.
- Coverage percentages do not drop.

## Solution

### Source files to move

Into `backend/src/auth/account/`:

- `account.service.ts`
- `account-edit-abuse-guard.service.ts`

Into `backend/src/auth/account/dto/` (from `backend/src/auth/dto/`):

- `update-account.dto.ts`

### Specs to move

Into `backend/tests/auth/account/`:

- `account.service.spec.ts`
- `account.service.update.spec.ts`
- `account.service.update-rejections.spec.ts`
- `account-edit-abuse-guard.service.spec.ts`
- `auth.controller.account.e2e-spec.ts`

### Notes for this concern

- `auth.controller.account.e2e-spec.ts` moves here because it drives the account routes, even though `auth.controller.ts` stays at the root.
- `src/bank/accounts/account.service.ts` is a different file with the same name; leave it alone.
- `dto/user-field-changes.dto.ts`, `user-update.service.ts`, `user-locale.ts` and `assert-any-field-present.ts` stay at the auth root: they are shared.
- `tests/auth/support/account-service-setup.ts` stays in the shared `tests/auth/support/` folder, like `admin-service-setup.ts` did in #332. Only its import paths change.
- `tests/auth/auth.controller.spec.ts` stays at the root but imports `AccountService`, so its import path changes.

### Docs

Update the paths of moved files. Re-check with a search over `docs/agents/` and `AGENTS.md`. Known today:

- `docs/agents/environment-variables.md`: the `WARD_ACCOUNT_EDIT_*` rows point at `backend/src/auth/account-edit-abuse-guard.service.ts`.
- `docs/agents/backend/routes/auth.md` and `docs/agents/backend/routes/auth/account.md` describe the routes but name no file paths today, so they probably need no change.

### Rules

- Use `git mv`, so every move shows up as a rename. Aim for similarity ≥ 90%; a small file may fall below that when only its import lines changed.
- Rewrite every relative import this breaks in `src/auth/**` and `tests/auth/**` (including `support/` and the `*.test-support.ts` fixtures). Keep the `.js` extension on every specifier.
- Do not rename, split or merge files. `auth.module.ts`, `auth.controller.ts`, `auth.service.ts` and the shared `entities/` stay at the auth root, so `app.module.ts` and `tests/database/integration/test-data-source.ts` do not change.
- Imports between concern folders are allowed, because auth is one module.
- If implementing this shows a clearly better owner for a file, it may move elsewhere, provided the PR records the change.

## Benefits

- The account code and its tests are each found in one folder, named like the existing docs.
- Brings auth one step closer to the project-wide "tests mirror the source" convention.
