# Plan: Remove old issue references: product, deployment and architecture docs

Issue: [194-remove-old-issue-references-product-deployment-and-architecture-docs.md](../issues/194-remove-old-issue-references-product-deployment-and-architecture-docs.md)

## Overview
Make `product.md`, `deployment.md`, `architecture/backend.md`, `architecture/frontend.md`,
`summary.md` and the module table of `AGENTS.md` state the current system without history
references, fixing the two stale claims (MySQL TLS, bank Calendar views). Documentation only,
all of it in the architect's scope; no specialist agent has work.

## Context
Checked against the code and GitHub while planning:

- TLS is implemented: `backend/src/database/mysql-ssl.ts` verifies certificates and refuses to
  boot in production without `WARD_MYSQL_SSL=true`. `deployment.md` already states this under
  *CircleCI project variables* and *Provisioning checklist*, so removing the two false claims
  needs no replacement text.
- The Calendar views exist (`frontend/assets/js/components/resources/bank/calendar/`) and #77
  is closed.
- Of #82–#104, only #85 is closed; every open one is linked from a `modules/bank/` page,
  `modules/bank.md` or `modules/auth/organizations.md`, so the "linked from" sentences hold.
- #10, #11, #26, #47, #49, #77, #85, #119, #125 and #144 are closed. #82, #83, #98 and #99
  are open.
- No link anywhere targets `deployment.md#known-gaps`, so removing that heading breaks no
  anchor.

## Implementation Steps

### Step 1 — Pure deletions
Commit separately from Step 2.

- `docs/agents/deployment.md`:
  - Under *Out of scope for the release pipeline*, remove the whole *TLS between the backend and
    MySQL* bullet (the Navi bullet stays).
  - Remove the *Known gaps* heading and its only bullet.
  - Under *Reference*, remove only the `Epic:` line; the three external links stay.
- `docs/agents/summary.md`: in the *Deployment* entry, delete the sentence "Folded from the
  deployment specs of Epic #10."
- `docs/agents/architecture/frontend.md`:
  - *Owner context*: drop "(#47)" and ", #49", keeping "(starting with `bank`)".
  - *Permissions (organization roles)*: drop "(#144)".
  - Leave "#49+" in the fenced directory tree.
- `docs/agents/product.md`, reconciliation bullet under `bank`: "(Epic #85, see
  [Reconciliation](...))" becomes "(see [Reconciliation](modules/bank/reconciliation.md))".

Reflow any paragraph left with short or overlong lines.

### Step 2 — Rewrites

- `docs/agents/product.md`:
  - Module table, `Bank` row: status becomes `Implemented`.
  - `bank` intro: replace "Decided by Epics #26, #119 (provider bills) and #85
    (reconciliation) and documented in [Bank](modules/bank.md):" with "Documented in
    [Bank](modules/bank.md):". The bullets below already carry the provider-bill and
    reconciliation behaviour.
  - Sentence after the bullets: "it deferred" loses its antecedent flavour once the epics go;
    state it directly, e.g. "The concerns `bank` defers are open GitHub epics, linked from each
    `modules/bank/` page."
  - *Deferred*, *Bank and organization follow-ups*: drop the "(#82–#104)" range, e.g. "every
    concern still deferred by the bank and organization specs is tracked as an open epic, linked
    from the page of [Bank](modules/bank.md) or [Organizations](modules/auth/organizations.md)
    that mentions it."
  - Keep the #99 / #98 entry under *Deferred* and the #82 / #83 entry under *What's still open*
    with their links.
- `docs/agents/architecture/backend.md`, `bank_provider_expense_details` row: replace "The seven
  schedule columns were dropped in #125 — the schedule lives on `bank_provider_bills`" with
  "The schedule lives on `bank_provider_bills`".
- `AGENTS.md`: `bank` row status becomes `Implemented`; set `_Last updated:_` to the date of the
  change (2026-12-03, or later if implemented later). No other change.

## Files to Change
- `docs/agents/product.md` — remove history references, fix the bank status, reword the epic
  range; keep open-work entries.
- `docs/agents/deployment.md` — remove the false TLS claims, the *Known gaps* section and the
  Epic reference line.
- `docs/agents/architecture/backend.md` — state where the provider schedule lives, without #125.
- `docs/agents/architecture/frontend.md` — drop #47, #49 and #144 outside fenced blocks.
- `docs/agents/summary.md` — drop the Epic #10 sentence.
- `AGENTS.md` — bank status and last-updated date.

## Notes
- Verification: scan the six files for `github.com/darthjee/<repo>/(issues|pull)/` and `#N`.
  The only remaining hits should be #98, #99, #82 and #83 in `product.md` and "#49+" in the
  `architecture/frontend.md` code block. Re-scan before editing, in case the files moved on.
- Links removed: `product.md` loses #77, #26, #119 and #85 (both occurrences);
  `deployment.md` loses #11 (both) and #10. Diff the links to confirm no non-issue link is lost.
- Read each modified page top to bottom for dangling references and check that lists and tables
  still render.
- PR description: list the removed links and, per removed sentence, whether its content was
  preserved in the page or was empty. No CI job needs running locally for a docs-only change.
- Out of scope, worth a separate issue if no existing one covers it:
  `docs/agents/modules/bank.md` still calls the Calendar views (#77) open, and
  `docs/agents/modules/bank/ui.md` also references #77.
- Leave the unrelated untracked file `docs/agents/issues/85-reconciliation.md` alone.
