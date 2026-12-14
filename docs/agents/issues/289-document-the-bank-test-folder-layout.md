# Issue: Document The Bank Test Folder Layout

## Description

Part of Epic #277 (organize the flat Bank test folder by concern). Record the concern-folder layout of `backend/tests/bank/` and its placement rule in the docs, so new Bank specs land in the right folder while the folder children of #277 are being merged, and after.

~~Blocked by #259~~ (Move bank tests to `backend/tests/bank`) — #259 is closed; the docs describe the post-#259 path. This issue does not depend on the folder children of #277 and can land before them.

## Generalized convention (goal for all modules)

The Bank layout is not a Bank-only rule: it is the first instance of a project-wide goal for every backend module's tests. The docs should state the general convention, with Bank as the worked example.

- **Tests mirror the source tree.** The end goal is that `backend/tests/<module>/<concern>/` mirrors `backend/src/<module>/<concern>/`. `core` already does this (`src/core/auth/` ↔ `tests/core/auth/`, etc.).
- **Source sub-folders are coming too.** `backend/src/bank/` is flat today; it will itself be split into concern sub-folders (`backend/src/bank/<concern>/`) matching the test folders. Until that happens, the Bank test folders are defined by the module doc; afterwards they simply mirror the source. The source split is out of scope here and is tracked in follow-up Epics (see below).
- **Placement rule (generic):** a spec mirrors the source path of the unit under test — `src/<module>/<concern>/<file>.ts` is tested in `tests/<module>/<concern>/<file>.spec.ts` (for e2e specs, the concern of the controller/route it drives). While a module's source is still flat, the concern is the one the module doc assigns to that source file; the file-name prefix is a hint, not the rule.
- **Root and `support/`:** module-level and cross-concern specs and shared `*.test-support.ts` fixtures stay at the module's test root; `support/` holds the shared e2e harness and doubles and is not split.
- **Small modules may stay flat.** Concern sub-folders are the goal for modules with several concerns; a small module (e.g. `health`, 2 specs) keeps its specs flat in `backend/tests/<module>/`. No fixed numeric threshold — split when the module's source gains concern sub-folders.
- **Scope: backend only.** The convention covers `backend/` modules. Frontend `specs/` and proxy `extension/tests/` are out of scope and their docs are left unchanged.
- **Where the general rule lives:** in the Backend section of `docs/agents/contributing.md`, because the rule governs the source layout as well as the tests: a module's source is organized into concern sub-folders (`src/<module>/<concern>/`) once it has several concerns, and its tests mirror that layout. `docs/agents/modules/<module>.md` only lists the module's own folders.
- **Per-module docs:** each `docs/agents/modules/<module>.md` documents its own concern folders (Bank's `## Tests` section is the first one).

**Follow-up Epics** (to be split later):
- #297 — Split `backend/src/bank` into concern sub-folders.
- #298 — Move `auth` specs to `backend/tests/auth` and mirror source concern folders.
- #299 — Move `database` specs to `backend/tests/database` and mirror source concern folders.
- #300 — Move `mail` specs to `backend/tests/mail` and mirror source concern folders.

This changes the Changes list: `contributing.md` gets the general rule (not just a pointer to Bank), and `bank.md#tests` documents the Bank instance plus a note that the folders will mirror `src/bank/<concern>/` once the source is split.

## Other considerations

- **Alternatives:** (a) a separate `docs/agents/architecture/tests.md` — rejected, the rule governs source layout too, so it belongs with the other backend layout rules in `contributing.md`; (b) documenting only Bank — rejected, the goal applies to every backend module; (c) project-wide incl. frontend/proxy — rejected for now (scope: backend only).
- **Edge cases:**
  - *Transitional state:* the docs describe the target layout while some #277 children (#286–#288) and the follow-up Epics (#297–#300) are still open. `contributing.md` states the convention as the goal; legacy locations (`src/<module>/tests/`, flat `src/bank/`) are tolerated until their Epic lands. New specs follow the target layout.
  - *Spec covering several concerns:* stays at the module's test root.
  - *E2E spec driving routes from several concerns:* goes to the concern of the controller it primarily drives; if none dominates, root.
- **Backward compatibility:** docs-only; no code, test or config change. Jest already discovers specs in nested folders (the merged #277 children prove it).
- **Testing strategy:** no automated tests; review that every folder listed in `bank.md#tests` exists (or is pending in an open #277 child), links resolve, and touched docs stay under 300 lines.
- **Performance / security / data sensitivity / memory / caching / owning module:** not applicable — documentation only, owned by the architect agent.

## Changes

1. Add a `## Tests` section to `docs/agents/modules/bank.md` (and an entry in its Index) stating:
   - Bank specs live in `backend/tests/bank/`, grouped one level deep by concern: `accounts/`, `account-types/`, `bills/`, `provider-bills/`, `transactions/`, `transfers/`, `transfer-links/`, `reconciliations/`, `accountant/`, `calendar/`.
   - **Placement rule:** a spec goes to the folder of the unit under test, meaning the source file it is named after or, for e2e specs, the controller/route it drives. The file-name prefix is a hint, not the rule (`accountant*` goes to `accountant/`, not `accounts/`). Note that once `backend/src/bank/` is split (#297), the folders mirror `src/bank/<concern>/` and the rule becomes "mirror the source path".
   - Module-level and cross-concern specs (config, loader, lazy loading, settings, helpers, currency, ledger date, pagination, occurrences, org roles) and the shared fixtures `account.test-support.ts` / `bank-controllers.test-support.ts` stay at the root.
   - `support/` holds the shared e2e harness and in-memory doubles and is not split by concern.
   - A new concern folder is created only when the concern has no folder yet and the spec cannot stay at the root.
2. In the Backend section of `docs/agents/contributing.md`, replace/extend the "specs are under the module's `tests/` folder" rule with the general convention (see "Generalized convention" above), covering source and tests together:
   - Specs live in `backend/tests/<module>/`, never colocated in `src/`.
   - A module with several concerns organizes its source into `src/<module>/<concern>/`, and its tests mirror that layout in `backend/tests/<module>/<concern>/`; small modules may stay flat.
   - Generic placement rule (mirror the source path of the unit under test), root exceptions (module-level/cross-concern specs, shared `*.test-support.ts`) and `support/`.
   - Each module's doc lists its own folders (e.g. `modules/bank.md#tests`).
3. Keep every touched doc under the 300-line cap (see #262; no automated check exists). `contributing.md` and `modules/bank.md` are both ~151 lines today, so the additions fit; only move the Bank section into `docs/agents/modules/bank/tests.md` if it would push `bank.md` past the cap.

## Acceptance criteria

- `docs/agents/modules/bank.md` (or a linked sub-doc) documents the folder list, the placement rule, the root exceptions and `support/`.
- `docs/agents/contributing.md` (Backend section) states the general source + tests convention (location, mirroring, placement rule, root/`support/`, small modules flat) and links to `modules/bank.md#tests`.
- Frontend and proxy docs are unchanged.
- No code or test file changes.

Responsible agent: **architect**.
