# Issue: Move the frontend bank clients to client/bank/

## Description

Part of Epic #372, which groups the flat `frontend/assets/js/client/` and `frontend/specs/assets/js/client/` folders into `api/`, `auth/`, `bank/` and `events/`. This issue moves the bank clients, their shared body helpers and their specs.

Pure move: no behaviour change.

**Sequencing:** the four sub-issues run one after another (`events/`, `auth/`, `bank/`, `api/`), because many files import from more than one folder. `events/` (#373) and `auth/` (#374) are merged, so this one is ready to start. `api/` comes after it.

Responsible agent: **frontend**.

## Problem

Nine of the client sources belong to the bank module, but nothing in the flat folder says so: names such as `TransfersClient`, `CalendarClient` and `accountBodies` do not mention bank, and `AccountsClient`, which is about user accounts, looks like one of them.

## Expected Behavior

- The files listed below live at their new paths, and no import, JSDoc reference or doc uses the old ones.
- `yarn test`, `yarn lint` and `yarn build` pass in `frontend/`.
- The number of specs run is the same before and after, and the PR records both numbers. Coverage does not drop.
- The diff contains only renames, path updates and the documentation listed below.

## Solution

### Source files

Move from `frontend/assets/js/client/` to `frontend/assets/js/client/bank/`:

- `BankClient.js`
- `accountBodies.js`
- `TypedAccountsClient.js`
- `TransfersClient.js`
- `ReconciliationsClient.js`
- `AccountantClient.js`
- `BillsClient.js`
- `ProviderBillsClient.js`
- `CalendarClient.js`

### Specs

Paths are relative to `frontend/specs/assets/js/client/`.

| From | To |
|---|---|
| `BankClientSpec.js` | `bank/BankClient/BankClientSpec.js` |
| `BankClientInvestmentsSpec.js` | `bank/BankClient/BankClientInvestmentsSpec.js` |
| `BankClientProvidersSpec.js` | `bank/BankClient/BankClientProvidersSpec.js` |
| `accountBodiesSpec.js` | `bank/accountBodiesSpec.js` |
| `TypedAccountsClientSpec.js` | `bank/TypedAccountsClientSpec.js` |
| `TransfersClientSpec.js` | `bank/TransfersClientSpec.js` |
| `ReconciliationsClientSpec.js` | `bank/ReconciliationsClientSpec.js` |
| `AccountantClientSpec.js` | `bank/AccountantClientSpec.js` |
| `BillsClientSpec.js` | `bank/BillsClientSpec.js` |
| `ProviderBillsClientSpec.js` | `bank/ProviderBillsClientSpec.js` |
| `CalendarClientSpec.js` | `bank/CalendarClientSpec.js` |

`BankClient` has 3 specs, so they go in a folder named after it. This is the backend convention from #344: only a source file with two or more specs gets a folder, spec file names do not change, and the source file itself gets no extra folder.

### Paths to update

59 files import these sources, counting the client files and the specs themselves (rechecked on `main` after #374). Neither `client/auth/`, `client/events/`, the API core nor `frontend/specs/support/` imports a bank client today.

- The moved files import `ApiClient.js` and `pickDefined.js`, which have not moved yet, from `'../…'`.
- `'../utils/context/ownerContext.js'` becomes `'../../utils/context/ownerContext.js'`.
- Imports between the moved files do not change.
- Moved specs are one level deeper: `'../../../../assets/…'` becomes `'../../../../../assets/…'`, and `'../../../support/…'` becomes `'../../../../support/…'`. The specs in `BankClient/` are two levels deeper.
- JSDoc: no `{@link module:client/…}` reference names a bank client today (rechecked after #374).

### Rules

- Use `git mv`, so review shows renames.
- Change only import paths, JSDoc references and documentation. Do not rename, merge or split any file, and do not change test behaviour.
- Update every importer in `frontend/assets/` and `frontend/specs/`, including `frontend/specs/support/`. Leave no re-export file at the old paths.
- If a file that belongs in this folder was added since this issue was written, move it by the same rule.
- No configuration changes: the spec and coverage patterns are recursive.
- Finish by searching for the old paths in `frontend/`, `AGENTS.md`, `docs/agents/` (except `issues/` and `plans/`), `.claude/agents/` and `.github/agents/`.

### Documentation

- `docs/agents/architecture/frontend.md`:
  - the `client/` entry of the folder tree: list the bank files under `bank/`, in the style of the existing `auth/` and `events/` lists, and keep the note that the bank clients are context-aware;
  - the `common/reconciliation/` entry, which says `ReconciliationsClient` is in `client/`: change it to `client/bank/`.
- `docs/agents/modules/bank/ui/reconciliation.md` names `ReconciliationsClient.js` without a folder, so it does not change.
- The general `client/<Name>Client.js` convention in the docs and agent files is updated by the `api/` sub-issue, not here.

## Notes

- `bank/` is not split further by concern, as the backend is: almost every folder would hold a single file.
