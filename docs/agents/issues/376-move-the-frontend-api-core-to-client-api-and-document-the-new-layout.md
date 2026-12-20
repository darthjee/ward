# Issue: Move the frontend API core to client/api/ and document the new layout

## Description

Part of Epic #372, which groups the flat `frontend/assets/js/client/` and `frontend/specs/assets/js/client/` folders into `api/`, `auth/`, `bank/` and `events/`. This issue moves the HTTP core and its specs, then documents the finished layout.

Pure move: no behaviour change.

**Sequencing:** the last of the four sub-issues (`events/` #373, `auth/` #374, `bank/` #375, `api/`). Its blocker, the `bank/` move, is merged (#379), so this issue can start.

Responsible agent: **frontend**.

## Problem

After the other three sub-issues, the HTTP core is all that is left at the root of `client/`, and the docs do not say yet where a new client or its specs go.

## Expected Behavior

- The files listed below live at their new paths, and no import, JSDoc reference or doc uses the old ones.
- `yarn test`, `yarn lint` and `yarn build` pass in `frontend/`.
- The number of specs run is the same before and after, and the PR records both numbers. Coverage does not drop.
- The diff contains only renames, path updates and the documentation listed below.
- No file is left at the root of `frontend/assets/js/client/` or `frontend/specs/assets/js/client/`.
- The docs say where a new client and its specs go.

## Solution

### Source files

Move from `frontend/assets/js/client/` to `frontend/assets/js/client/api/`:

- `ApiClient.js`
- `ApiError.js`
- `isSessionExpired.js`
- `pickDefined.js`

### Specs

Paths are relative to `frontend/specs/assets/js/client/`.

| From | To |
|---|---|
| `ApiClientSpec.js` | `api/ApiClient/ApiClientSpec.js` |
| `ApiClientErrorExtrasSpec.js` | `api/ApiClient/ApiClientErrorExtrasSpec.js` |
| `ApiClientSkipAuthRecoverySpec.js` | `api/ApiClient/ApiClientSkipAuthRecoverySpec.js` |
| `ApiErrorSpec.js` | `api/ApiErrorSpec.js` |
| `isSessionExpiredSpec.js` | `api/isSessionExpiredSpec.js` |
| `pickDefinedSpec.js` | `api/pickDefinedSpec.js` |

`ApiClient` has 3 specs, so they go in a folder named after it. This is the backend convention from #344: only a source file with two or more specs gets a folder, spec file names do not change, and the source file itself gets no extra folder.

### Paths to update

About 85 files import these sources, counting the client files and the specs themselves. Recheck the list before starting.

- `ApiClient.js` imports `'../auth/AuthSession.js'`, `'../events/LoginModalEvents.js'` and `'../events/PermissionEvents.js'`.
- The clients in `auth/` and `bank/` import from `'../api/…'`.
- Most of the other edits are imports of `ApiError.js` in components and their specs.
- Moved specs are one level deeper: `'../../../../assets/…'` becomes `'../../../../../assets/…'`, and `'../../../support/…'` becomes `'../../../../support/…'`. The specs in `ApiClient/` are two levels deeper.
- JSDoc: `{@link module:client/ApiClient}` becomes `module:client/api/ApiClient` in `AuthEvents.js`, `LoginModalEvents.js`, `PermissionEvents.js`, `AuthSession.js` and `components/resources/accounts/pages/controllers/AuthorizationRequestsController.js`.

### Rules

- Use `git mv`, so review shows renames.
- Change only import paths, JSDoc references and documentation. Do not rename, merge or split any file, and do not change test behaviour.
- Update every importer in `frontend/assets/` and `frontend/specs/`, including `frontend/specs/support/`. Leave no re-export file at the old paths.
- If a file that belongs in this folder was added since this issue was written, move it by the same rule.
- No configuration changes: the spec and coverage patterns are recursive.
- Finish by searching for the old paths in `frontend/`, `AGENTS.md`, `docs/agents/` (except `issues/` and `plans/`), `.claude/agents/` and `.github/agents/`.

### Documentation

Paths of the moved files:

- `docs/agents/architecture/frontend.md`: the `client/` entry of the folder tree.
- `docs/agents/architecture/frontend/api-errors.md`: `ApiClient.js`, `ApiError.js` and `isSessionExpired.js`.
- `docs/agents/architecture/frontend/auth-flow.md`: `ApiClient.js`.

The finished layout:

- `docs/agents/contributing.md`, frontend section: describe the `client/` folders (`api/`, `auth/`, `bank/`, `events/`, and one folder per future domain module), and the spec folder for a source file with two or more specs. Say that the spec folders are only applied to `client/` so far.
- `docs/agents/architecture/frontend.md`: correct "one spec per source file".
- Change `client/<Name>Client.js` to `client/<module>/<Name>Client.js` in `docs/agents/architecture/frontend.md`, `docs/agents/architecture/modular-pattern.md`, `docs/agents/folder-structure.md`, `docs/agents/flow.md`, `.claude/agents/frontend.md` and `.github/agents/frontend.agent.md`.

### Notes

- `api/` and `auth/` import from each other, because `ApiClient` uses `AuthSession`. The dependency already exists and is not a circular import between files.
