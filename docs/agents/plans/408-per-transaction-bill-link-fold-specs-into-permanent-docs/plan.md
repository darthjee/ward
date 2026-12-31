# Plan: Per-transaction bill link — fold specs into permanent docs

Issue: [408-per-transaction-bill-link-fold-specs-into-permanent-docs.md](../../issues/408-per-transaction-bill-link-fold-specs-into-permanent-docs.md)

## Overview
Docs-only fold of `docs/agents/specs/per-transaction-bill-link/` into the permanent Bank docs,
following the hub's Fold map. No specialist agent owns any of these files.

## Context
#405, #406 and #407 are closed and the hub is `Ready`. The implementation sub-issues already
documented most of the contract, so the fold fills gaps, fixes stale wording and adds provenance
footers.

The issue's copy of the Fold map differs from the hub's on a few rows; the hub's map is carried
out, and the issue's extra destinations (`bills.md`, `bills/payments.md`) receive content too.
The hub also declares one Future epic (card statement bill link), while the issue says there is
none and asks for no epic: no GitHub epic is created, and the concern is recorded under
*Deferred* so it is not lost. This is flagged in the PR.

## Implementation Steps

### Step 1 — Fold the content
Complete the bill link content in the destinations, fix wording that still says there is no
transaction-to-bill link, and end each receiving section with the provenance footer.

### Step 2 — Close the spec
Move the index row to Completed specs and delete the spec folder.

## Files to Change
- `docs/agents/modules/bank/transactions.md` — product decision, model, lifecycle, deferred
- `docs/agents/modules/bank/bills.md` — projection, lifecycle, ownership, deferred
- `docs/agents/modules/bank/bills/payments.md` — source of truth and traceability
- `docs/agents/backend/routes/bank/transactions.md` — response field, security and queries
- `docs/agents/modules/bank/ui.md` — client presentation
- `docs/agents/modules/bank/provider-expense.md`, `docs/agents/modules/bank/bills/provider-bills.md`
  — stale "no link" wording
- `docs/agents/specs.md` — index rows
- `docs/agents/specs/per-transaction-bill-link/` — deleted
