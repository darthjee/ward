# Frontend Plan: Move the frontend event buses to client/events/

Main plan: [plan.md](plan.md)

## Overview
`git mv` three sources and three specs into `client/events/`, rewrite the paths in their importers, and update three architecture docs.

## Context
First of the four sub-issues of Epic #372, blocked by nothing. The importer list was rechecked while planning and matches the issue: 12 files in `frontend/assets/js/` and 23 in `frontend/specs/`. `PermissionEvents.js` imports nothing but has a JSDoc reference to update. All imports are static; there are no dynamic `import()` calls to these files.

The frontend agent owns the whole change, including the three docs, as the issue states.

## Implementation Steps

### Step 1 — Move the files and update every path

1. Before changing anything, run `yarn coverage` and record the spec count and the overall coverage.
2. Recheck the importers, and check for any new event bus added to `client/`, which moves by the same rule:

   ```bash
   grep -rnE "(client|\.)/(AuthEvents|LoginModalEvents|PermissionEvents)\b" frontend/assets frontend/specs
   ```

3. Create `frontend/assets/js/client/events/` and `frontend/specs/assets/js/client/events/`, and `git mv` the six files.
4. Rewrite the paths, changing nothing else in each file:
   - Importers outside `client/`, and all specs: `client/<Bus>.js` becomes `client/events/<Bus>.js`. The `../` prefix does not change, except in the moved specs.
   - `client/ApiClient.js` and `client/AuthStatus.js`: `'./<Bus>.js'` becomes `'./events/<Bus>.js'`.
   - The three moved specs: add one `../` to both the source import and the `support/fakeWindow.js` import.
   - JSDoc in `events/PermissionEvents.js` and `AuthStatus.js`: `module:client/AuthEvents` becomes `module:client/events/AuthEvents`. Leave `module:client/ApiClient` references alone, because that file does not move here.
5. Leave no re-export file at the old paths.

### Step 2 — Update the docs and verify

1. Update the docs:
   - `frontend.md`: in the `client/` entry of the folder tree, list the three buses under an `events/` line, keeping the "403 → role refresh" note. The remaining clients stay listed as they are.
   - `auth-flow.md`: `client/LoginModalEvents.js` (twice) and `client/AuthEvents.js` gain `events/`.
   - `owner-context.md`: `client/PermissionEvents.js` gains `events/`.
   - Mentions of a bus by name only (`user-approval.md`, `api-errors.md`, the agent definitions) have no path and need no change.
2. Search for old paths. This must print nothing:

   ```bash
   grep -rnE "(client|\.)/(AuthEvents|LoginModalEvents|PermissionEvents)\b" \
     frontend/assets frontend/specs AGENTS.md docs/agents .claude/agents .github/agents \
     --exclude-dir=issues --exclude-dir=plans
   ```

3. Run coverage, test, lint and build. The spec count must equal the one from Step 1, and coverage must not drop.
4. Check with `git diff -M --stat origin/main` that the six files show as renames and that only the files below changed (plus this issue's own issue and plan files).
5. Record the before and after spec counts in the PR description.

## Files to Change

Moved, in `frontend/assets/js/client/`:
- `AuthEvents.js` → `events/AuthEvents.js`
- `LoginModalEvents.js` → `events/LoginModalEvents.js`
- `PermissionEvents.js` → `events/PermissionEvents.js` (and JSDoc)

Moved, in `frontend/specs/assets/js/client/` (and import depth):
- `AuthEventsSpec.js` → `events/AuthEventsSpec.js`
- `LoginModalEventsSpec.js` → `events/LoginModalEventsSpec.js`
- `PermissionEventsSpec.js` → `events/PermissionEventsSpec.js`

Import paths, in `frontend/assets/js/`:
- `client/ApiClient.js`
- `client/AuthStatus.js` (and JSDoc)
- `utils/locale/DisplayLocaleLoader.js`
- `components/common/ModalRedirect.jsx`
- `components/common/header/controllers/HeaderController.js`
- `components/common/header/hooks/useAuthEffect.js`
- `components/common/loginModal/LoginModal.jsx`
- `components/common/loginModal/controllers/LoginModalController.js`
- `components/common/loginModal/hooks/useLoginModal.js`
- `components/common/ownerContext/controllers/OrgListController.js`
- `components/common/ownerContext/controllers/forbiddenRefreshEffect.js`
- `components/resources/accounts/pages/ResetPasswordLanding.jsx`

Import paths, in `frontend/specs/`:
- `support/fetchSequence.js`
- `support/fetchSequenceSpec.js`
- `assets/js/client/ApiClientSpec.js`
- `assets/js/client/ApiClientErrorExtrasSpec.js`
- `assets/js/client/ApiClientSkipAuthRecoverySpec.js`
- `assets/js/client/AuthStatusSpec.js`
- `assets/js/utils/locale/DisplayLocaleLoaderSpec.js`
- `assets/js/components/common/ModalRedirectSpec.js`
- `assets/js/components/common/header/controllers/HeaderControllerSpec.js`
- `assets/js/components/common/header/hooks/useAuthEffectSpec.js`
- `assets/js/components/common/loginModal/LoginModalSpec.js`
- `assets/js/components/common/loginModal/controllers/LoginModalControllerSpec.js`
- `assets/js/components/common/loginModal/controllers/LoginModalControllerDeniedSpec.js`
- `assets/js/components/common/loginModal/controllers/LoginModalControllerStatusRecheckSpec.js`
- `assets/js/components/common/loginModal/controllers/LoginModalControllerWrongPasswordSpec.js`
- `assets/js/components/common/loginModal/hooks/useLoginModalSpec.js`
- `assets/js/components/common/ownerContext/controllers/OrgListControllerSpec.js`
- `assets/js/components/common/ownerContext/controllers/forbiddenRefreshEffectSpec.js`
- `assets/js/components/resources/accounts/pages/ResetPasswordLandingSpec.js`
- `assets/js/components/resources/accounts/pages/controllers/RegisterControllerSpec.js`

Documentation, in `docs/agents/architecture/`:
- `frontend.md`
- `frontend/auth-flow.md`
- `frontend/owner-context.md`

## CI Checks
Run from the project root, through docker-compose only:
- `frontend/`: `docker-compose run --rm ward_fe yarn coverage` (CI job: `jasmine`)
- `frontend/`: `docker-compose run --rm ward_fe yarn lint` (CI job: `frontend-checks`)
- `frontend/`: `docker-compose run --rm ward_fe yarn test` and `docker-compose run --rm ward_fe yarn build` (required by the issue; not run by CI on a branch push)

## Notes
- No configuration change is needed: the Jasmine and c8 patterns in `frontend/package.json` are recursive.
- The untracked issue files for #261 and #262 in `docs/agents/issues/` are unrelated. Do not stage them.
- No endpoint, auth logic or user input handling changes, so no `security` or `cache` review is needed.
