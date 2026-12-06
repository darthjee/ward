# Issue: Linked transfers: fold the specs into the permanent docs

## Description

Last sub-issue of the *Linked transfers* epic ([#86](https://github.com/darthjee/ward/issues/86)): fold the transfer definition into the permanent docs, as #157 did for Reconciliation. Every sub-issue it depends on has merged: #182, #183, #184, #185, #186, #180 (bill payments) and #181 (link / unlink). The routes doc split (#205) has merged too, so this issue targets the split layout under `docs/agents/backend/routes/bank/`.

The spec was never a `docs/agents/specs/<feature>/` folder. It lives in #86's issue body, which is the source to fold from. The docs describe **shipped** behaviour, so check every point against the merged code (`backend/src/bank/transfers.controller.ts`, `transfer-pair.writer.ts`, `transfer-pair-guards.ts`, `transfer-conflicts.ts`, `transaction.writer.ts`, `core/error-codes.ts`, and the frontend `transfers/` folder).

## Problem

The permanent docs only partly describe linked transfers:

- `docs/agents/modules/bank/transfers.md` documents only link / unlink (#181). It says the full model page is completed by #187.
- `docs/agents/backend/routes/bank/transfers.md` documents only `TransferLinksController`. The `POST <base>/accounts/:accountId/transfers.json` create route (`TransfersController`) has no reference.
- `docs/agents/modules/bank/transactions.md` (the "Deferred: *Linked transfers*" note and the Deferred list) and `docs/agents/modules/bank/reconciliation.md` (out-of-scope line and Deferred list) still describe linked transfers as deferred to #86.
- The rest of the definition (scope, sign convention, edit / delete semantics, the pair rule, cache constraint, alternatives) exists only in #86's issue body.

## Solution

- **`docs/agents/modules/bank/transfers.md`**: extend it into the full concern page and keep the existing link / unlink sections. Add:
  - scope: same owner only, allowed account types (no `provider_expense`), the sign convention, one currency
  - the link model: `bank_transfers` plus `transfer_id` on both rows, `ON DELETE RESTRICT`
  - creating a transfer
  - edit / delete semantics: mirrored amount; date, description and notes stay independent; deleting one side deletes both
  - the pair rule over the lock matrix (`TRANSFER_COUNTERPART_CLEARED`)
  - edge cases and roles
  - the `transfer` response field
  - performance: the batched counterpart query
  - alternatives considered
  - a **Deferred** section
  - remove the "completed by #187" line
- **`docs/agents/modules/bank.md`**:
  - a `Transfer` row in the Entities table
  - update the `bank/transfers.md` row of the concern index so it describes the whole page
  - `TransfersController` in the Routes paragraph, if it is not already accurate
  - the cache-class / module-shape notes, if affected
- **Routes (split layout from #205)**:
  - `docs/agents/backend/routes/bank/transfers.md`: add the `POST <base>/accounts/:accountId/transfers.json` create route (body, success shape, errors, minimum role, cache class) and the `transfer` response field, next to the existing link / unlink section
  - `docs/agents/backend/routes/bank/transactions.md`: the pair-aware `PATCH` / `DELETE` errors
  - the `docs/agents/backend/routes/bank.md` index (controller list, Parts list) and `docs/agents/backend/routes.md`, if they need it
- **`docs/agents/modules/bank/transactions.md`**: replace the "Deferred: *Linked transfers* (#86)" note and the Deferred-list entry with links to the transfers page.
- **`docs/agents/modules/bank/bills.md`**: make sure the bill-payment notes point at the transfers page and #180; leave no stale #86 deferral.
- **`docs/agents/modules/bank/reconciliation.md`**:
  - add the pair rule next to the lock matrix
  - update the out-of-scope line and the Deferred list, which still list linked transfers as deferred
- **`docs/agents/modules/bank/ui.md`**: the new-transfer form, the ⇄ marker and the locks on linked rows, next to the existing link / unlink section.
- **Cache constraint**: record (in `transfers.md` and `docs/agents/architecture/caching.md` or the bank module's cache notes) that bank currently invalidates the whole owner prefix. If it ever moves to per-account invalidation, transfer writes must list **both** accounts' paths.
- **Follow-up epic**: open a GitHub epic for **Recurring / scheduled transfers**, which #86 left out of scope. Link it from the `Deferred` section of `transfers.md`.
- **`docs/agents/specs.md`**: add a `Linked transfers` row to **Completed specs**. It names the pages folded into, the epic `#86` and the recurring-transfers epic as its follow-up. Active specs stays "none".
- **Transient material**: remove any leftover issue or plan files under `docs/agents/issues/` or `docs/agents/plans/` that existed only for #180–#186, except this issue's own files.
- **Close the epic**: the PR body closes both #187 and #86, since this is #86's last sub-issue.

### Out of scope

Code changes.

## Benefits

- The permanent docs become the single source of truth for linked transfers, so nobody has to read the closed epic's issue body.
- Removes stale "deferred to #86" statements that contradict the shipped code.
- The deferred recurring-transfers concern is tracked by a real issue instead of being lost when #86 closes.
