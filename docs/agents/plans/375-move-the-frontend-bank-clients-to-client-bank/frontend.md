# Frontend Plan: Move the frontend bank clients to client/bank/

Main plan: [plan.md](plan.md)

## Overview
Move the bank clients and their specs with `git mv`, fix the import paths, and update `docs/agents/architecture/frontend.md`. Same shape as #374 (commit `4eea427b`).

## Context
Third of four sequential sub-issues of Epic #372. `client/events/` and `client/auth/` are merged; `ApiClient.js`, `ApiError.js`, `isSessionExpired.js` and `pickDefined.js` stay in `client/` until the `api/` sub-issue.

Checked on this branch: 59 files import a bank client (7 client sources, 24 files under `components/resources/bank/`, 11 client specs, 17 component specs). `AccountantClient.js` and `accountBodies.js` import no other bank client but also need path changes, because they move. No file under `specs/support/` imports a bank client, there are no dynamic imports of them, and no `{@link module:client/...}` names one.

## Implementation Steps

### Step 1 — Move the sources and specs, and fix the imports

1. Before changing anything, run the specs and record the number of specs and the coverage totals.
2. `git mv` the nine sources to `frontend/assets/js/client/bank/`.
3. `git mv` the specs to `frontend/specs/assets/js/client/bank/`; the three `BankClient*Spec.js` files go to `bank/BankClient/`. File names do not change.
4. In the moved sources:
   - `'./ApiClient.js'` becomes `'../ApiClient.js'`, and `'./pickDefined.js'` (only in `accountBodies.js`) becomes `'../pickDefined.js'`;
   - `'../utils/context/ownerContext.js'` becomes `'../../utils/context/ownerContext.js'`;
   - imports between the moved files stay `'./...'`.
5. In the moved specs, add the new depth, and add `bank/` only to imports of bank clients:

   | Spec location | Assets prefix | Support prefix |
   |---|---|---|
   | `bank/` | `'../../../../../assets/js/client/...'` | `'../../../../support/...'` |
   | `bank/BankClient/` | `'../../../../../../assets/js/client/...'` | `'../../../../../support/...'` |

   `TypedAccountsClientSpec.js` also imports `ApiClient.js`, and `CalendarClientSpec.js` imports `ApiError.js`: those two keep `client/` without `bank/`.
6. In the 24 source files and 17 specs under `components/resources/bank/`, change `client/<BankFile>.js` to `client/bank/<BankFile>.js`. List them with:

   ```bash
   git grep -nE "client/(BankClient|accountBodies|TypedAccountsClient|TransfersClient|ReconciliationsClient|AccountantClient|BillsClient|ProviderBillsClient|CalendarClient)\.js" -- frontend
   ```

   The same command must return nothing at the end. Leave imports of `ApiClient.js`, `ApiError.js`, `isSessionExpired.js`, `auth/` and `events/` alone.

### Step 2 — Update the documentation and verify

1. In `docs/agents/architecture/frontend.md`:
   - `common/reconciliation/` entry: `(ReconciliationsClient in client/)` becomes `(ReconciliationsClient in client/bank/)`;
   - `client/` entry: remove `BankClient`, `AccountantClient` and `BillsClient` from the top-level list, and add a `bank/` list in the style of `auth/` and `events/`, naming all nine files and keeping the note that the bank clients are context-aware.
2. Do not change the general `client/<Name>Client.js` convention (it belongs to the `api/` sub-issue), nor `docs/agents/modules/bank/ui/reconciliation.md`, which names no folder.
3. Search for the old paths in `frontend/`, `AGENTS.md`, `docs/agents/` (except `issues/` and `plans/`), `.claude/agents/` and `.github/agents/`.
4. Run the specs, lint and build. The spec count must equal the one from Step 1 and coverage must not drop.
5. Check with `git diff -M --stat origin/main` that the moved files show as renames and that nothing unrelated changed. Put both spec counts in the PR description.

## Files to Change
- `frontend/assets/js/client/{BankClient,accountBodies,TypedAccountsClient,TransfersClient,ReconciliationsClient,AccountantClient,BillsClient,ProviderBillsClient,CalendarClient}.js` — move to `client/bank/`, fix relative imports
- `frontend/specs/assets/js/client/{BankClient,BankClientInvestments,BankClientProviders}Spec.js` — move to `client/bank/BankClient/`, fix imports
- `frontend/specs/assets/js/client/{accountBodies,TypedAccountsClient,TransfersClient,ReconciliationsClient,AccountantClient,BillsClient,ProviderBillsClient,CalendarClient}Spec.js` — move to `client/bank/`, fix imports
- `frontend/assets/js/components/resources/bank/**` — import paths in 24 files
- `frontend/specs/assets/js/components/resources/bank/**` — import paths in 17 files
- `docs/agents/architecture/frontend.md` — folder tree entries

## CI Checks
Run from the repository root, never on the host:
- `frontend`: `docker-compose run --rm ward_fe yarn coverage` (CI job: `jasmine`); `yarn test` runs the same specs
- `frontend`: `docker-compose run --rm ward_fe yarn lint` (CI job: `frontend-checks`)
- `frontend`: `docker-compose run --rm ward_fe yarn build` (no CI job on ordinary pushes; required by the issue)

## Notes
- No re-export files at the old paths, no renames of files or symbols, and no configuration changes: the spec and coverage patterns are recursive.
- If `main` gains another bank client before implementation, move it by the same rule.
- Two untracked issue files (#261, #262) are in the working tree; leave them out of the commits.
