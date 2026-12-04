# Plan: Split Bank Routes doc

Issue: [205-split-bank-routes-doc.md](../../issues/205-split-bank-routes-doc.md)

## Overview

Split the 718-line `docs/agents/backend/routes/bank.md` into an index (base paths, shared
rules, minimum role, settings) plus seven per-controller parts under
`docs/agents/backend/routes/bank/`, as a pure move. Rewrite every inbound link whose anchor
moves, update the routes hub and the bank module page's `## Routes` section, and prove the
route inventory is unchanged.

## Context

The page documents ten controllers at once and mixes route shapes, restated business rules and
cross-cutting rules. A reader needing one route has to load the whole page. The issue fixes the
destination of every section, the anchor policy (cross-cutting anchors `#shared-rules`,
`#minimum-role`, `#settings` stay in the index; everything else travels with its content; no
stub anchors) and the full inbound-link rewrite table. No text is rewritten, no rule is
dropped, and `TransfersController` is not added (that is #187's job).

Documentation only: the work is owned by the architect (`docs/agents/` scope). No backend,
frontend, infra, proxy or cache change.

## Steps

- [01 — Record the route inventory before the split](plan/01-inventory-before.md)
- [02 — Create the seven part files](plan/02-create-parts.md)
- [03 — Rewrite `bank.md` as the index](plan/03-rewrite-index.md)
- [04 — Rewrite inbound links](plan/04-rewrite-inbound-links.md)
- [05 — Update entry pages (hub and bank module)](plan/05-update-entry-pages.md)
- [06 — Verify inventory, links and anchors](plan/06-verify.md)

## Notes

- No CI job lints or checks `docs/agents/`; verification is the manual/grep procedure in
  step 06. Automated link/anchor checking is a separate follow-up issue.
- Re-grep line numbers instead of trusting the ones in the issue (taken at `f18e3f9`).
- If #187 or #181 land on `main` before this branch is based, take the "before" inventory from
  the page as it stands on the branch base and distribute any new content by the same
  per-controller rule (transfer route → new `bank/transfers.md`; transaction-route changes →
  `bank/transactions.md`).
- `auth.md`, `admin.md`, `docs/agents/index.md` and `docs/agents/summary.md` are not edited.
- The untracked `docs/agents/issues/85-reconciliation.md` in the worktree is unrelated and must
  not be committed with this change.
