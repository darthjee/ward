# Issue: Move the frontend event buses to client/events/

## Description

Part of Epic #372, which groups the flat `frontend/assets/js/client/` and `frontend/specs/assets/js/client/` folders into `api/`, `auth/`, `bank/` and `events/`. This issue moves the three `window`-event buses and their specs.

Pure move: no behaviour change.

**Sequencing:** first of the four sub-issues, blocked by nothing. They run one after another (`events/`, `auth/`, `bank/`, `api/`), because many files import from more than one folder.

Responsible agent: **frontend**.

## Problem

The three event buses share one style and are used by both the clients and the components, but they sit between the HTTP clients in a flat folder of 21 sources, and their specs in a flat folder of 27.

## Expected Behavior

- The files listed below live at their new paths, and no import, JSDoc reference or doc uses the old ones.
- `yarn test`, `yarn lint` and `yarn build` pass in `frontend/`.
- The number of specs run is the same before and after, and the PR records both numbers. Coverage does not drop.
- The diff contains only renames, path updates and the documentation listed below.

## Solution

### Source files

Move from `frontend/assets/js/client/` to `frontend/assets/js/client/events/`:

- `AuthEvents.js`
- `LoginModalEvents.js`
- `PermissionEvents.js`

### Specs

Paths are relative to `frontend/specs/assets/js/client/`.

| From | To |
|---|---|
| `AuthEventsSpec.js` | `events/AuthEventsSpec.js` |
| `LoginModalEventsSpec.js` | `events/LoginModalEventsSpec.js` |
| `PermissionEventsSpec.js` | `events/PermissionEventsSpec.js` |

### Paths to update

35 files import these sources today. Recheck the list before starting:

- 12 in `frontend/assets/js/`: `ApiClient.js` and `AuthStatus.js` in `client/`, `utils/locale/DisplayLocaleLoader.js`, and 9 under `components/` (login modal, header, owner context, `ModalRedirect.jsx` and `ResetPasswordLanding.jsx`).
- 23 in `frontend/specs/`: the 3 moved specs, 4 other client specs, 14 under `components/` and `utils/`, and 2 in `support/` (`fetchSequence.js` and `fetchSequenceSpec.js`).

- `ApiClient.js` and `AuthStatus.js` stay where they are for now, so they import `'./events/…'`.
- Moved specs are one level deeper: `'../../../../assets/…'` becomes `'../../../../../assets/…'`, and `'../../../support/…'` becomes `'../../../../support/…'`.
- JSDoc: `{@link module:client/AuthEvents}` in `PermissionEvents.js` and `AuthStatus.js` becomes `module:client/events/AuthEvents`.

### Rules

- Use `git mv`, so review shows renames.
- Change only import paths, JSDoc references and documentation. Do not rename, merge or split any file, and do not change test behaviour.
- Update every importer in `frontend/assets/` and `frontend/specs/`, including `frontend/specs/support/`. Leave no re-export file at the old paths.
- If a file that belongs in this folder was added since this issue was written, move it by the same rule.
- No configuration changes: the spec and coverage patterns are recursive.
- Finish by searching for the old paths in `frontend/`, `AGENTS.md`, `docs/agents/` (except `issues/` and `plans/`), `.claude/agents/` and `.github/agents/`.

### Documentation

- `docs/agents/architecture/frontend.md`: the `client/` entry of the folder tree.
- `docs/agents/architecture/frontend/auth-flow.md`: `LoginModalEvents.js` (twice) and `AuthEvents.js`.
- `docs/agents/architecture/frontend/owner-context.md`: `PermissionEvents.js`.

### Notes

- The three sources import nothing, so only their importers and specs change.
