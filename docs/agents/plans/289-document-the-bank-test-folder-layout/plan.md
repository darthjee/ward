# Plan: Document The Bank Test Folder Layout

Issue: [289-document-the-bank-test-folder-layout.md](../../issues/289-document-the-bank-test-folder-layout.md)

## Overview

This change is docs-only and the architect owns it. It records the concern-folder layout of
`backend/tests/bank/` and its placement rule in `docs/agents/modules/bank.md` (new `## Tests`
section). It also states the general backend convention in the Backend section of
`docs/agents/contributing.md`: source in `src/<module>/<concern>/`, tests mirrored in
`tests/<module>/<concern>/`, root exceptions, `support/`, and small modules staying flat. No
code, test or config file changes.

## Context

- Part of Epic #277. #259 (move Bank specs to `backend/tests/bank/`) is closed, and seven
  concern folders are merged: `accounts/`, `account-types/`, `bills/`, `provider-bills/`,
  `transactions/`, `transfers/` and `transfer-links/`. Three are still pending in open
  children: `reconciliations/` (#286), `accountant/` (#287) and `calendar/` (#288). Their specs
  (`reconciliation*`, `accountant*`, `calendar.*`) still sit at the `backend/tests/bank/` root
  today.
- Specs that stay at the Bank test root are `bank.config`, `bank-module.loader`,
  `bank-lazy-loading.e2e`, `settings.controller` / `settings.e2e`, `bank-helpers`,
  `bank-small-helpers`, `currency`, `ledger-date`, `pagination`, `occurrences` and
  `org-roles.e2e`. The shared fixtures `account.test-support.ts` and
  `bank-controllers.test-support.ts` also stay at the root. `support/` holds the e2e harness
  (`build-bank-test-app.ts`, `*-e2e.ts`), fixtures and in-memory doubles.
- `backend/src/bank/` is still flat apart from `account-types/`, `dto/` and `entities/`. Its
  split into concern folders is #297. Follow-up Epics #298–#300 move the `auth`, `database`
  and `mail` specs out of `src/<module>/tests/`.
- `contributing.md` and `modules/bank.md` are both 151 lines, against the 300-line cap (#262).
- Today `contributing.md` line 100–102 lists `tests/` as part of the module folder structure,
  and line 108–111 says specs live "under the module's `tests/` folder". Step 2 must rewrite
  both so they don't contradict the new "never colocated in `src/`" rule.

## Implementation Steps

### Step 1 — Add a `## Tests` section to `docs/agents/modules/bank.md`

1. Add a row to the `## Index` table that points at the new section, for example
   `| [Tests](#tests) | Layout of backend/tests/bank/: concern folders, placement rule, root, support/ |`.
2. Add a `## Tests` section. A good place is after `## Module shape`, at the end of the file.
   It must state:
   - Bank specs live in `backend/tests/bank/`, grouped one level deep by concern:
     `accounts/`, `account-types/`, `bills/`, `provider-bills/`, `transactions/`,
     `transfers/`, `transfer-links/`, `reconciliations/`, `accountant/` and `calendar/`. A
     short table (folder → what it covers, e.g. `accountant/` → accountant controller, service,
     charges query, DTOs) is optional.
   - **Placement rule:** a spec goes to the folder of the unit under test. That is the source
     file it is named after or, for an e2e spec, the controller or route it drives. The
     file-name prefix is a hint, not the rule: `accountant*` goes to `accountant/`, not
     `accounts/`. An e2e spec that drives routes from several concerns goes to the concern of
     the controller it mainly drives, or to the root if none dominates.
   - **Root:** module-level and cross-concern specs stay at the root. These cover config,
     loader, lazy loading, settings, helpers, currency, ledger date, pagination, occurrences
     and org roles. The shared fixtures `account.test-support.ts` and
     `bank-controllers.test-support.ts` also stay at the root.
   - **`support/`:** holds the shared e2e harness, fixtures and in-memory doubles, and is not
     split by concern.
   - **New folders:** a new concern folder is created only when the concern has no folder yet
     and the spec cannot stay at the root.
   - **Future:** once `backend/src/bank/` is split (#297), the folders mirror
     `src/bank/<concern>/` and the rule becomes "mirror the source path". Link to the general
     convention in [contributing.md](../contributing.md#backend-backend).
3. Keep it to about 25–30 lines, so `bank.md` stays well under 300. Move it to
   `docs/agents/modules/bank/tests.md` (and link it from the Index) only if it would pass the
   cap.

### Step 2 — State the general convention in `docs/agents/contributing.md` (Backend section)

1. In the **One module per concern** bullet, remove `tests/` from the list of in-module
   folders, or reword it so the bullet no longer implies colocated specs.
2. Replace the second half of the **File naming** bullet ("specs are … under the module's
   `tests/` folder, never colocated…") with a new **Tests mirror the source** bullet, or a
   short sub-list. It must cover:
   - Specs (`<name>.spec.ts` / `<name>.e2e-spec.ts`) live in `backend/tests/<module>/`, never
     colocated in `src/`.
   - A module with several concerns organizes its source into `src/<module>/<concern>/`, and
     its tests mirror that layout in `backend/tests/<module>/<concern>/`. A small module (e.g.
     `health`) may keep its source and specs flat. There is no numeric threshold: split when
     the source gains concern sub-folders.
   - **Placement rule:** `src/<module>/<concern>/<file>.ts` is tested in
     `tests/<module>/<concern>/<file>.spec.ts`. An e2e spec goes to the concern of the
     controller or route it drives. While a module's source is still flat, the concern is the
     one that module's doc assigns; the file-name prefix is a hint, not the rule.
   - **Root and `support/`:** module-level and cross-concern specs and shared
     `*.test-support.ts` fixtures stay at the module's test root. `support/` holds the shared
     e2e harness and doubles and is not split.
   - **Transitional state:** legacy locations (`src/<module>/tests/` for auth, database, mail
     and core, and the flat `src/bank/`) are tolerated until their Epic lands (#297–#300). New
     specs follow the target layout.
   - Each module's doc lists its own folders, for example
     [Bank → Tests](modules/bank.md#tests).
   - Scope is backend only. Leave the Frontend section untouched.
3. Keep the **Specs mirror source** frontend bullet and every frontend and proxy doc unchanged.
4. Check that both anchors resolve: `modules/bank.md#tests` and the back-link to
   `contributing.md#backend-backend`. The heading `### Backend (\`backend/\`)` gives the
   GitHub slug `backend-backend`. Verify it on the rendered page, or drop the anchor and link
   to the file.

## Files to Change

- `docs/agents/modules/bank.md`: new Index row and a new `## Tests` section (Step 1).
- `docs/agents/contributing.md`: in the Backend section, reword the module-structure bullet
  and add the general source + tests convention, linking to `modules/bank.md#tests`
  (Step 2).

## CI Checks

- `docs/` is not in the CI table in `contributing.md`, so no CircleCI test or check job
  covers these files. Nothing needs to run locally. Review by hand that:
  - every folder listed in `bank.md#tests` exists under `backend/tests/bank/` or is pending
    in an open #277 child (#286 `reconciliations/`, #287 `accountant/`, #288 `calendar/`);
  - links and anchors resolve;
  - `wc -l docs/agents/contributing.md docs/agents/modules/bank.md` shows both under 300.

## Notes

- The issue says `core` already mirrors as `src/core/auth/` ↔ `tests/core/auth/`. In the
  repo, core's specs are in `backend/src/core/tests/<group>/`, mirroring the groups but still
  inside `src/`; `backend/tests/` contains only `bank/` today. The docs should cite core only
  as an example of group mirroring, and count `src/core/tests/` as a legacy location
  alongside auth, database and mail. No follow-up Epic covers core yet, so mention it as one
  that is untracked.
- `docs/agents/architecture/modular-pattern.md` (lines 101 and 185, "Adding a new module")
  and `docs/agents/architecture/backend.md` (the folder tree under `src/` showing `tests/`)
  still describe in-module `tests/` folders. The issue doesn't ask for these to change, so
  this plan leaves them alone. Optionally, add a one-line pointer in modular-pattern.md's
  `tests/` bullet to the contributing.md convention, or leave them for the follow-up Epics.
- The docs describe a target layout that is only partly in place (#286–#288 and #297–#300
  are open). The wording must make clear that this is the goal and that legacy locations are
  tolerated.
- Docs-only: there are no security, cache, data-access or product-owner implications, and no
  specialist agent is needed.
