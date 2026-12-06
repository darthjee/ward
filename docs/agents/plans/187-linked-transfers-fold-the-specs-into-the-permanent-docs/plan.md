# Plan: Linked transfers: fold the specs into the permanent docs

Issue: [187-linked-transfers-fold-the-specs-into-the-permanent-docs.md](../../issues/187-linked-transfers-fold-the-specs-into-the-permanent-docs.md)

## Overview

Docs-only issue, owned by the architect (`docs/agents/` is the architect's scope; no code
changes). Fold the *Linked transfers* definition from epic #86's issue body into the permanent
docs, checked point by point against the merged code, the same way #157 folded Reconciliation.
Also open the *Recurring / scheduled transfers* follow-up epic, record the cache constraint, add
the Completed-specs row, and close #86 together with #187.

## Context

- Source of truth for the definition: #86's issue body
  (`gh issue view 86 --json body -q .body`), sections *Scope*, *Edit and delete semantics*,
  *Reconciliation interplay*, *Edge cases*, *Data sensitivity and roles*, *Link model*,
  *API and UI shape*, *Owning module*, *Backward compatibility*, *Caching*, *Performance*,
  *Alternative solutions*.
- The docs must describe **shipped** behaviour. Where #86 and the code disagree, the code wins
  and the docs follow the code. Known example already spotted: `core/error-codes.ts` has a
  `TRANSFER_DIRECTION_FIXED` code, while #86 only says "sign flip → 400"; document the real
  status and code.
- Current state of the docs (found during planning):
  - `modules/bank/transfers.md` covers only link / unlink (#181) and still says "The full model
    page is completed by #187".
  - `backend/routes/bank/transfers.md` covers only `TransferLinksController`; the
    `POST <base>/accounts/:accountId/transfers.json` create route is undocumented.
  - `backend/routes/bank.md`: the **Minimum role** table has no row for the create route; the
    **Parts** list describes Transfers as link / unlink only. The controller list already names
    `TransfersController`.
  - `backend/routes.md`: the bank sub-list has no *Transfers* entry.
  - `backend/routes/bank/transactions.md`: the transaction response and the ledger envelope
    example omit the `transfer` field; PATCH / DELETE errors omit the pair codes.
  - `modules/bank.md`: Entities table has no `Transfer` row; the index row for
    `bank/transfers.md` describes link / unlink only. Routes paragraph is already accurate.
  - `modules/bank/transactions.md`: "Deferred: *Linked transfers* (#86)" note (around line 116)
    and the Deferred list entry (around line 170).
  - `modules/bank/reconciliation.md`: out-of-scope line (line 44), no pair rule next to the
    Lock matrix, Deferred list entry (line 318).
  - `modules/bank/bills/payments.md` lines 98–99 still frame bill payments as "part of the
    *Linked transfers* epic"; `modules/bank/bills.md` edge case 3 already points at the pair
    rules.
  - `modules/bank/ui.md` has a *Linked transfers: link / unlink* section only; nothing on the
    new-transfer form, the ⇄ marker or the pair locks.
  - `architecture/caching.md` documents `InvalidatesOwner()` but not the transfer constraint.
  - `docs/agents/issues/` and `docs/agents/plans/` hold only #187's own files, so the
    transient-cleanup item is expected to be a no-op (re-check at implementation time).

## Steps

- [01 — Collect the shipped facts](plan/01-collect-shipped-facts.md)
- [02 — Complete the transfers concern page](plan/02-transfers-concern-page.md)
- [03 — Routes reference](plan/03-routes-reference.md)
- [04 — Cross-references in the module pages](plan/04-module-cross-references.md)
- [05 — Cache constraint](plan/05-cache-constraint.md)
- [06 — Recurring-transfers follow-up epic](plan/06-recurring-transfers-epic.md)
- [07 — Completed specs, cleanup and PR](plan/07-specs-cleanup-and-pr.md)

## CI Checks

- No code changes, so no backend / frontend jobs are affected. Check every new or edited
  relative link resolves (e.g. `grep -o '](\([^)]*\.md[^)]*\))'` over the edited files and
  `test -f` each target) and that no `#86` "deferred" phrasing remains:
  `grep -rn '#86\|issues/86' docs/agents` should only hit the epic links in `transfers.md`,
  `specs.md` and `bills/payments.md`.

## Notes

- Never install or run tooling on the host; step 01's exploration goes through the `backend`
  and `frontend` agents (read-only).
- Keep the existing link / unlink sections of `modules/bank/transfers.md`,
  `backend/routes/bank/transfers.md` and `modules/bank/ui.md` intact; only add around them and
  drop the "completed by #187" line.
- Prefer linking over duplicating: the concern page owns the rules; routes pages own the
  per-endpoint reference; other pages link to them.
- #93 (moving an account between owners) constraint: keep it recorded on the transfers page.
