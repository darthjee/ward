# Frontend Plan: Move the frontend auth clients to client/auth/

Issue: [374-move-the-frontend-auth-clients-to-client-auth.md](../../issues/374-move-the-frontend-auth-clients-to-client-auth.md)

Main plan: [plan.md](plan.md)

## Overview
Use `git mv` for 5 source files and 7 specs, then update relative imports, one JSDoc link and three docs. The diff must contain nothing else.

## Context
Second sub-issue of Epic #372. `client/events/` (#373) is already merged into this branch. `ApiClient`, `ApiError`, `pickDefined`, `isSessionExpired` and the bank clients stay in the flat folder; later sub-issues move them.

## Implementation Steps

### Step 1 — Move the files and update the imports

1. Before moving anything, run `yarn test` and record the number of specs and the coverage summary. #373 reported 3587 specs; use the number you measure.
2. Move with `git mv`:
   - From `frontend/assets/js/client/` to its `auth/` subfolder: `AccountsClient.js`, `AdminClient.js`, `AuthSession.js`, `AuthStatus.js`, `OrganizationsClient.js`.
   - From `frontend/specs/assets/js/client/` to its `auth/AccountsClient/` subfolder: `AccountsClientSpec.js`, `AccountsClientAuthorizationRequestsSpec.js`, `AccountsClientPublicRoutesSpec.js`.
   - From `frontend/specs/assets/js/client/` to its `auth/` subfolder: `AdminClientSpec.js`, `AuthSessionSpec.js`, `AuthStatusSpec.js`, `OrganizationsClientSpec.js`.
3. Update the imports inside the client folder:

   | File | Changes |
   |---|---|
   | `auth/AccountsClient.js` | `'../ApiClient.js'`, `'../pickDefined.js'`; `'./AuthSession.js'` is unchanged |
   | `auth/AdminClient.js` | `'../ApiClient.js'`, `'../pickDefined.js'`; JSDoc `module:client/AccountsClient` becomes `module:client/auth/AccountsClient` |
   | `auth/AuthStatus.js` | `'../events/AuthEvents.js'`; `'./AccountsClient.js'` and `'./AuthSession.js'` are unchanged |
   | `auth/OrganizationsClient.js` | `'../ApiClient.js'` |
   | `auth/AuthSession.js` | none (its `module:client/ApiClient` link stays, as `ApiClient` does not move here) |
   | `ApiClient.js` | `'./auth/AuthSession.js'` |

4. Update the imports in the moved specs. Besides the depth change, the paths of the five moved clients gain `auth/`; the paths of `ApiClient`, `ApiError` and `events/` do not:
   - Directly in `auth/`: `'../../../../assets/…'` becomes `'../../../../../assets/…'`. In `OrganizationsClientSpec.js`, `'../../../support/fetchSequence.js'` becomes `'../../../../support/fetchSequence.js'`.
   - In `auth/AccountsClient/`: `'../../../../assets/…'` becomes `'../../../../../../assets/…'`.
5. In every other importer (listed under Files to Change), insert `auth/` after `client/` in the paths of the five moved clients. Some files import more than one of them.

### Step 2 — Update the docs and verify

1. Update the docs:
   - `docs/agents/architecture/frontend.md`: in the `client/` entry of the folder tree, list the five clients under `auth/ (…)`, in the style already used for `events/ (…)`, and remove them from the flat list.
   - `docs/agents/architecture/frontend/auth-flow.md`: `client/AccountsClient.js` and `client/AuthSession.js` become `client/auth/…`.
   - `docs/agents/architecture/frontend/user-approval.md`: `client/AuthStatus.js` becomes `client/auth/AuthStatus.js`.
2. Search for leftovers from the repository root. This command must print nothing:

   ```bash
   grep -rnE "client/(AccountsClient|AdminClient|AuthSession|AuthStatus|OrganizationsClient)" \
     frontend/assets frontend/specs AGENTS.md docs/agents .claude/agents .github/agents \
     --exclude-dir=issues --exclude-dir=plans
   ```

   It does not catch sibling imports (`'./AuthSession.js'`); the build and the specs cover those.
3. Run `yarn test`, `yarn lint` and `yarn build`. The spec count must equal the one from Step 1, and coverage must not drop.
4. Check the diff against `origin/main` with rename detection (`git diff -M --stat`): the 12 moved files must show as renames, with no re-export file at the old paths.
5. Record the spec count before and after in the PR description.

## Files to Change

Moved, and updated where Step 1 says so: the 5 source files and 7 specs listed in Step 1.

Import path updates only, in `frontend/assets/js/`:
- `client/ApiClient.js`
- `components/common/awaitingApproval/controllers/AwaitingApprovalController.js`
- `components/common/header/Header.jsx`
- `components/common/header/controllers/HeaderController.js`
- `components/common/loginModal/controllers/LoginModalController.js`
- `components/common/ownerContext/controllers/OrgListController.js`
- `components/resources/accounts/pages/controllers/AuthorizationRequestsController.js`
- `components/resources/accounts/pages/controllers/MyAccountController.js`
- `components/resources/accounts/pages/controllers/RegisterController.js`
- `components/resources/admin/pages/controllers/AdminUserEditController.js`
- `components/resources/admin/pages/controllers/AdminUsersController.js`
- `components/resources/organizations/pages/controllers/OrganizationFormController.js`
- `components/resources/organizations/pages/controllers/OrganizationLoader.js`
- `utils/locale/DisplayLocaleLoader.js`
- `utils/polling/AuthorizationRequestPoller.js`

Import path updates only, in `frontend/specs/`:
- `assets/js/client/ApiClientSkipAuthRecoverySpec.js`
- `assets/js/client/ApiClientSpec.js`
- `assets/js/components/common/awaitingApproval/controllers/AwaitingApprovalControllerSpec.js`
- `assets/js/components/common/header/HeaderSpec.js`
- `assets/js/components/common/header/controllers/HeaderControllerSpec.js`
- `assets/js/components/common/loginModal/controllers/LoginModalControllerDeniedSpec.js`
- `assets/js/components/common/loginModal/controllers/LoginModalControllerSpec.js`
- `assets/js/components/common/loginModal/controllers/LoginModalControllerStatusRecheckSpec.js`
- `assets/js/components/common/loginModal/controllers/LoginModalControllerWrongPasswordSpec.js`
- `assets/js/components/common/ownerContext/controllers/OrgListControllerSpec.js`
- `assets/js/components/resources/accounts/pages/controllers/RegisterControllerSpec.js`
- `assets/js/components/resources/organizations/pages/controllers/OrganizationLoaderSpec.js`
- `assets/js/utils/locale/DisplayLocaleLoaderSpec.js`
- `support/fetchSequence.js`
- `support/fetchSequenceSpec.js`

Documentation:
- `docs/agents/architecture/frontend.md` — folder tree
- `docs/agents/architecture/frontend/auth-flow.md` — two paths
- `docs/agents/architecture/frontend/user-approval.md` — one path

## CI Checks
Run through docker-compose from the repository root, never on the host:
- `frontend`: `docker-compose run --rm ward_fe yarn test` (CI job: `jasmine`, which runs the `coverage` script)
- `frontend`: `docker-compose run --rm ward_fe yarn lint` (CI job: `frontend-checks`)
- `frontend`: `docker-compose run --rm ward_fe yarn build` (no CI check job runs it, so run it locally)

## Notes
- The importer list was checked on this branch after #373: 39 files, counting the client files and the moved specs. Recheck it before starting, and move any new auth client by the same rule.
- `.claude/agents/frontend.md`, `.github/agents/frontend.agent.md` and `docs/agents/contributing.md` mention these clients by name only, without a path, so they need no change.
- No configuration changes: the Jasmine pattern `specs/**/*[sS]pec.js` is recursive.
- No security or cache review is needed: no endpoint, auth logic or input handling changes.
