# Issue: Move auth sessions files to backend/src/auth/sessions

## Description

Part of Epic #298 (split `backend/src/auth/` into concern sub-folders mirrored by `backend/tests/auth/<concern>/`). This is sub-issue 6 of 6: it moves the **sessions** concern into `backend/src/auth/sessions/` and its specs into `backend/tests/auth/sessions/`. As the last one, it also closes the Epic's docs.

Pure move/refactor: no behaviour, API, route, schema, event or migration change.

**Sequencing:** Last of the six sequential moves. The other five (#330 to #334) are merged, so nothing blocks this one.

**Owner:** **backend** agent.

## Problem

The sessions source files sit flat in `backend/src/auth/` and their specs sit flat in `backend/tests/auth/`, mixed with every other auth concern. The project convention (`docs/agents/contributing.md`) is that a module with several concerns groups its source by concern and its tests mirror that layout.

## Expected Behavior

- The files listed below live in `backend/src/auth/sessions/` and `backend/tests/auth/sessions/`, and nowhere else.
- `yarn typecheck`, `yarn lint` and `yarn build` pass.
- Suite and test counts for unit/e2e and for integration are the same before and after. The PR records both.
- Coverage percentages do not drop.
- `docs/agents/modules/auth.md` documents the auth test layout, and `contributing.md` no longer lists auth as a legacy layout.

## Solution

### Source files to move

Into `backend/src/auth/sessions/`:

- `token.service.ts`
- `session.service.ts`
- `session-status.service.ts`

### Specs to move

Into `backend/tests/auth/sessions/`:

- `token.service.spec.ts`
- `session.service.spec.ts`
- `session-status.service.spec.ts`
- `auth.controller.refresh-logout.e2e-spec.ts`
- `auth.controller.refresh-logout.account-status.e2e-spec.ts`
- `auth.controller.refresh-status.e2e-spec.ts`

Also into `backend/tests/auth/sessions/` (from `backend/tests/auth/integration/`):

- `session.service.integration-spec.ts`
- `token-rotation.integration-spec.ts`

### Notes for this concern

- The three `auth.controller.refresh-*` e2e specs move here because they drive the session routes, even though `auth.controller.ts` stays at the root. `auth.service.refresh-logout.spec.ts` stays at the root: it is a unit spec of the root `auth.service.ts`.
- `tests/auth/integration/` disappears once its two specs move. `jest.integration.config.mjs` matches `*.integration-spec.ts` at any depth, so no Jest config changes. The shared harness in `tests/database/integration/` is not touched.
- `dto/refresh-token.dto.ts` stays in the root `dto/`: only the root `auth.controller.ts` uses it.
- Update the comments that name moved paths in `src/core/auth/access-token-payload.ts`, `src/core/auth/jwt.guard.ts` and `tests/auth/support/in-memory-repo.ts`. Leave the `github.com/darthjee/kerghan` URLs in comments unchanged: they point at another repository.

### Docs

Update the paths of moved files. Known today, to re-check with a search over `docs/agents/` and `AGENTS.md`:

- `docs/agents/backend/routes/auth.md`
- `docs/agents/backend/routes/admin.md` (`token.service.ts`)
- `docs/agents/modules/auth/jwt-refresh.md`

`docs/agents/environment-variables.md` no longer names any of the moved files, so it needs no change.

Then close the Epic's docs:

- In `docs/agents/modules/auth.md`, replace `## Testing` with a `## Tests` section modelled on `docs/agents/modules/bank.md#tests`: `tests/auth/<concern>/` mirrors `src/auth/<concern>/`, an e2e spec goes to the concern of the route it drives even when its controller is the root `auth.controller.ts`, and cross-concern specs, shared fixtures and `support/` stay at the root. Keep the still-useful descriptions of what the specs cover, with correct paths. The current section describes `tests/auth/auth.controller.e2e-spec.ts`, which no longer exists: replace that entry with the specs that cover those flows today (`auth.controller.login` and `auth.controller.guard` at the root, `auth.controller.refresh-logout*` in `sessions/`).
- In `docs/agents/contributing.md`, remove the auth entry (#298) from the tolerated legacy layouts and reword the sentence for the single remaining entry. Leave the `database` entry (#299) if it is still there (#299 is still open).

### Rules

- Use `git mv`, so every move shows up as a rename. Aim for similarity ≥ 90%; a small file may fall below that when only its import lines changed.
- Rewrite every relative import this breaks in `src/auth/**` and `tests/auth/**` (including `support/` and the `*.test-support.ts` fixtures). Keep the `.js` extension on every specifier.
- Do not rename, split or merge files. `auth.module.ts`, `auth.controller.ts`, `auth.service.ts` and the shared `entities/` stay at the auth root, so `app.module.ts` and `tests/database/integration/test-data-source.ts` do not change.
- Imports between concern folders are allowed, because auth is one module.
- If implementing this shows a clearly better owner for a file, it may move elsewhere, provided the PR records the change.

## Benefits

- Completes the auth split, so the placement rule is "mirror the source path" with no exceptions to remember.
- Removes one of the last legacy layouts listed in `contributing.md`.
