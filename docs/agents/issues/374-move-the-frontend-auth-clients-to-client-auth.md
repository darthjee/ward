# Issue: Move the frontend auth clients to client/auth/

## Description

Part of Epic #372, which groups the flat `frontend/assets/js/client/` and `frontend/specs/assets/js/client/` folders into `api/`, `auth/`, `bank/` and `events/`. This issue moves the authentication, session, admin and organization clients and their specs.

Pure move: no behaviour change.

**Sequencing:** the `events/` sub-issue (#373) is merged, so this one can start. The four run one after another (`events/`, `auth/`, `bank/`, `api/`), because many files import from more than one folder.

Responsible agent: **frontend**.

## Problem

The clients of the backend's `auth` module are mixed with the bank clients and the HTTP core in a flat folder, and the three `AccountsClient` specs are spread between the specs of other files.

## Expected Behavior

- The files listed below live at their new paths, and no import, JSDoc reference or doc uses the old ones.
- `yarn test`, `yarn lint` and `yarn build` pass in `frontend/`.
- The number of specs run is the same before and after, and the PR records both numbers. Coverage does not drop.
- The diff contains only renames, path updates and the documentation listed below.

## Solution

### Source files

Move from `frontend/assets/js/client/` to `frontend/assets/js/client/auth/`:

- `AccountsClient.js`
- `AdminClient.js`
- `AuthSession.js`
- `AuthStatus.js`
- `OrganizationsClient.js`

### Specs

Paths are relative to `frontend/specs/assets/js/client/`.

| From | To |
|---|---|
| `AccountsClientSpec.js` | `auth/AccountsClient/AccountsClientSpec.js` |
| `AccountsClientAuthorizationRequestsSpec.js` | `auth/AccountsClient/AccountsClientAuthorizationRequestsSpec.js` |
| `AccountsClientPublicRoutesSpec.js` | `auth/AccountsClient/AccountsClientPublicRoutesSpec.js` |
| `AdminClientSpec.js` | `auth/AdminClientSpec.js` |
| `AuthSessionSpec.js` | `auth/AuthSessionSpec.js` |
| `AuthStatusSpec.js` | `auth/AuthStatusSpec.js` |
| `OrganizationsClientSpec.js` | `auth/OrganizationsClientSpec.js` |

`AccountsClient` has 3 specs, so they go in a folder named after it. This is the backend convention from #344: only a source file with two or more specs gets a folder, spec file names do not change, and the source file itself gets no extra folder.

### Paths to update

39 files import these sources (checked after #373 was merged), counting the client files and the specs themselves. Recheck the list before starting.

- The moved clients import `ApiClient.js` and `pickDefined.js`, which have not moved yet, from `'../…'`, and the event bus from `'../events/AuthEvents.js'`.
- `ApiClient.js` stays where it is for now, so it imports `'./auth/AuthSession.js'`.
- Moved specs are one level deeper: `'../../../../assets/…'` becomes `'../../../../../assets/…'`, and `'../../../support/…'` becomes `'../../../../support/…'`. The specs in `AccountsClient/` are two levels deeper.
- JSDoc: `{@link module:client/AccountsClient}` in `AdminClient.js` becomes `module:client/auth/AccountsClient`.

### Rules

- Use `git mv`, so review shows renames.
- Change only import paths, JSDoc references and documentation. Do not rename, merge or split any file, and do not change test behaviour.
- Update every importer in `frontend/assets/` and `frontend/specs/`, including `frontend/specs/support/`. Leave no re-export file at the old paths.
- If a file that belongs in this folder was added since this issue was written, move it by the same rule.
- No configuration changes: the spec and coverage patterns are recursive.
- Finish by searching for the old paths in `frontend/`, `AGENTS.md`, `docs/agents/` (except `issues/` and `plans/`), `.claude/agents/` and `.github/agents/`.

### Documentation

- `docs/agents/architecture/frontend.md`: the `client/` entry of the folder tree.
- `docs/agents/architecture/frontend/auth-flow.md`: `AccountsClient.js` and `AuthSession.js`.
- `docs/agents/architecture/frontend/user-approval.md`: `AuthStatus.js`.

## Notes

- `AccountsClient` is about user accounts, not bank accounts, so it belongs here.
- `AdminClient` and `OrganizationsClient` go in `auth/` because the backend serves them from its `auth` module (`backend/src/auth/admin/` and `backend/src/auth/organizations/`).
- `isSessionExpired.js` is not part of this issue: it only inspects an `ApiError`, so it moves with `api/`.
