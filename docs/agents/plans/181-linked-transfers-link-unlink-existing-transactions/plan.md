# Plan: Linked transfers: link / unlink existing transactions

Issue: [181-linked-transfers-link-unlink-existing-transactions.md](../../issues/181-linked-transfers-link-unlink-existing-transactions.md)

## Overview

Add two write routes on the transaction sub-resource `…/accounts/:accountId/transactions/:transactionId/transfer.json`
(POST = link the path row to a named counterpart, DELETE = unlink) in the lazy `bank` module, and a
"Link as transfer" two-step picker plus an "Unlink transfer" confirmation on the shared
`bank/common` account detail ledger. No migration (#182's `bank_transfers` / `transfer_id` suffice),
no new GET route, nothing for Navi to warm.

## Dependencies (blocking)

All of #182, #183 (PR #193), #184 (PR #201), #185 (PR #190) and #186 (PR #191) are merged on `main`
(validated 2026-12-05). Their pieces are reused, never re-implemented:

- #183 — `TransferService`, transfers controller, destination resolver, `TRANSFER_SAME_ACCOUNT`,
  the `transfer` field on ledger/transaction responses, the `{ transfer: { id, source, destination } }`
  create response.
- #184 — pair-aware edit/delete, `TRANSFER_COUNTERPART_CLEARED`, and the `bank_transfers` row
  `FOR UPDATE` lock + lock order that unlink must share.
- #185 — frontend transfer client and destination-account select (shared account list).
- #186 — frontend linked-row marker.

If any of them is still missing when this plan is executed, the implementer must stop and report
rather than re-implement those pieces here (risk of conflicting duplicates). Where a step says
"extend X from #183/#185", create X only if the dependency landed without it.

## Agents involved

- [backend](backend.md)
- [frontend](frontend.md)
- [cache](cache.md) (review only)

After `backend` finishes, run the `security` review (new endpoints, user input) and the
`data-access` review; fix findings through `backend` and re-review.

## Shared contracts

### Routes

Both mounted by `@OwnerScopedController('bank')` → Personal `/bank/...`, organization `/orgs/:orgId/bank/...`.

| Method | Path | Body | Success | Min role | Cache |
|---|---|---|---|---|---|
| POST | `<base>/accounts/:accountId/transactions/:transactionId/transfer.json` | `{ "counterpart_transaction_id": <int ≥ 1> }` (strict, no other keys) | `201 { "transfer": { id, source, destination } }` — identical shape to #183's create response | `user` | `never` (`X-Skip-Cache`), class-level `InvalidatesOwner()` |
| DELETE | same path | none | `204`, empty body | `user` | `never`, `InvalidatesOwner()` |

Direction: the row with the negative amount is `source`, the positive one `destination`.

### Error responses (check order 404 → 400 → 422 → 409)

Envelope is the existing `{ error: { code, message, details? }, statusCode, timestamp }`.
`TRANSACTION_NOT_LINKABLE` additionally carries two string fields **inside `error`**:
`reason` (`"already_linked" | "payment_generated"`) and `side` (`"self" | "counterpart"`).

| Status | Code | When |
|---|---|---|
| 404 | (uniform owner 404) | path account/transaction missing, other owner, path account `provider_expense`, non-member |
| 403 | (uniform 403) | role below `user` |
| 400 | `VALIDATION_FAILED` | body missing/malformed `counterpart_transaction_id`, unknown keys |
| 422 | `TRANSACTION_NOT_FOUND` (new) | counterpart missing / other owner / on `provider_expense` / on archived account |
| 422 | `TRANSFER_SAME_ACCOUNT` (from #183) | counterpart on the path account (incl. the path row itself) |
| 422 | `CURRENCY_MISMATCH` (existing) | account currencies differ |
| 422 | `TRANSFER_AMOUNT_MISMATCH` (new) | `a.amount !== -b.amount` |
| 409 | `ACCOUNT_ARCHIVED` (existing) | path account archived (link only — unlink is allowed on archived) |
| 409 | `TRANSACTION_NOT_LINKABLE` (new) + `reason`, `side` | either row already linked, or payment-generated; also unlink on a bill-payment row (`reason: "payment_generated"`, `side: "self"`) |
| 409 | `TRANSACTION_NOT_LINKED` (new) | unlink on a row with `transfer_id IS NULL` |
| 409 | `CONCURRENT_UPDATE` (existing, via `mapDeadlock`) | lock timeout/deadlock |

### Ledger row fields the frontend relies on

`id`, `amount` (signed decimal string), `payment_generated` (bool), and #183's `transfer` (null when
unlinked; when linked, the counterpart account id/name as exposed by #183). No new response fields.

## Documentation (architect)

After backend and frontend finish, the architect updates permanent docs (this issue does not wait for #187):

- `docs/agents/modules/bank/transfers.md` — create (or extend if #187 landed): link/unlink semantics,
  validation table, unlink rules, reconciliation neutrality, concurrency/locks, edge cases 9–14.
- `docs/agents/backend/routes/bank.md` — Transfers section near `## Transactions`, rows in
  `## Minimum role`, new error codes in the error-code table, link/unlink check order, caching rows.
- `docs/agents/modules/bank/ui.md` — picker and unlink action.
