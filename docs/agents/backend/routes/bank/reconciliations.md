# Routes — Bank → Reconciliations

[Routes — Bank](../bank.md) holds the base paths, shared rules and minimum role.

Served by `ReconciliationsController`, delegating to the lazy `ReconciliationService`. The model,
lifecycle and lock rules are in [Reconciliation](../../../modules/bank/reconciliation.md). Each
write declares `@MinOrgRole`, enforced by `OwnerContextGuard` (everyday writes need `user`;
cancel is a DELETE and undo reverses a finished statement, so both need `admin`).

| Method | Route | Body | Success | Errors | Min role | Cache |
|---|---|---|---|---|---|---|
| GET | `<base>/accounts/:accountId/reconciliations.json?page=N` | — | `200` history envelope | `400` page; `404` | — | `user-scoped` |
| POST | `<base>/accounts/:accountId/reconciliations.json` | `statement_date`, `statement_balance` | `201` statement | `400` (date before `opening_date` or later than UTC today + 1 day, balance beyond the bound); `404`; `409 ACCOUNT_ARCHIVED`, `RECONCILIATION_OPEN`, `RECONCILIATION_OUT_OF_ORDER` | `user` | `never` |
| GET | `<base>/accounts/:accountId/reconciliations/:id.json` | — | `200` statement | `404` | — | `user-scoped` |
| PATCH | `<base>/accounts/:accountId/reconciliations/:id.json` | `statement_date?`, `statement_balance?` | `200` statement | `400`; `404`; `409 RECONCILIATION_FINISHED`, `RECONCILIATION_OUT_OF_ORDER`, `ACCOUNT_ARCHIVED` | `user` | `never` |
| DELETE | `<base>/accounts/:accountId/reconciliations/:id.json` | — | `204` (cancel, drops the ticks) | `404`; `409 RECONCILIATION_FINISHED`, `ACCOUNT_ARCHIVED` | `admin` | `never` |
| PATCH | `<base>/accounts/:accountId/reconciliations/:id/ticks.json` | `tick: id[]`, `untick: id[]` | `200` statement | `400`; `404` (an id not on the account, in either array); `409 RECONCILIATION_FINISHED`, `TRANSACTION_NOT_ELIGIBLE`, `ACCOUNT_ARCHIVED` | `user` | `never` |
| POST | `<base>/accounts/:accountId/reconciliations/:id/finish.json` | `{}` | `200` statement | `404`; `409 RECONCILIATION_UNBALANCED`, `RECONCILIATION_FINISHED`, `ACCOUNT_ARCHIVED` | `user` | `never` |
| POST | `<base>/accounts/:accountId/reconciliations/:id/undo.json` | `{}` | `200` statement (now `open`) | `404`; `409 RECONCILIATION_NOT_LATEST`, `RECONCILIATION_OPEN`, `RECONCILIATION_NOT_FINISHED`, `ACCOUNT_ARCHIVED` | `admin` | `never` |

- **One bulk ticks route** serves both a single checkbox (one id) and "tick all on page / untick
  all" (up to the 50-row ledger page). Both arrays are optional, at most 50 raw ids each, are
  de-duplicated, must be disjoint, and at least one must be non-empty; the whole batch is applied
  in one DB transaction and fails as a whole. Ticking a ticked row, or unticking an unticked one,
  is a no-op.
- **Statement response**: `{ id, status, statement_date, statement_balance, reconciled_at,
  cleared_balance, ticked_sum, difference, transaction_count, created_at, updated_at }`. On a
  finished statement `difference` is `"0…"` and `ticked_sum` is the amount it cleared. Every
  write returns it, so the summary bar updates from the response.
- **History envelope**: `{ reconciliations: [...], pagination: {...} }`, newest first by
  `statement_date` then `id`, 50 per page, with the standard `pagination` block. It includes the
  open statement (at the top). Each row carries `id`, `status`, `statement_date`,
  `statement_balance`, `reconciled_at`, `transaction_count` and `undoable` (true only on the
  latest finished statement when none is open).

## Reconciliation check order

1. Org or non-member 404, then the role 403 (so a `user` calling cancel or undo gets 403 for any
   statement id, even one that does not exist).
2. DTO-shape 400 from `@StrictBody()` (types, array size, unknown fields, the date rule), plus the
   ticks checks that need no account (empty after de-duplication, overlapping `tick` and `untick`).
3. Path 404: `parseId` on the account, the owner-scoped account lookup, the statement by
   `{ id, accountId }`, then the ticks ids (one account-scoped query).
4. Account-dependent 400: the balance against the account currency, and `statement_date` before
   `opening_date`.
5. `ACCOUNT_ARCHIVED`, then the state 409s (within a ticks batch: `RECONCILIATION_FINISHED`, then
   `TRANSACTION_NOT_ELIGIBLE`).

No 409 is reachable by a non-member, so a statement's state is never disclosed outside the
account's members. Every 409 message is fixed text.

## Reconciliation error codes

All 409, defined in `backend/src/core/http/error-codes.ts` with factories in
`backend/src/bank/reconciliations/reconciliation-conflicts.ts`:

| Code | When |
|---|---|
| `RECONCILIATION_OPEN` | Start while a statement is open; undo while a statement is open |
| `RECONCILIATION_FINISHED` | Edit, tick, cancel or finish on a finished statement |
| `RECONCILIATION_NOT_FINISHED` | Undo on a statement that is not finished |
| `RECONCILIATION_NOT_LATEST` | Undo on a finished statement that is not the latest |
| `RECONCILIATION_OUT_OF_ORDER` | A `statement_date` not strictly after the latest finished statement |
| `RECONCILIATION_UNBALANCED` | Finish while the difference is not 0 |
| `TRANSACTION_NOT_ELIGIBLE` | Tick of a row outside the date range, before the anchor, or cleared by another statement |
| `TRANSACTION_CLEARED` | Changing `amount` / `date` of, deleting, or undoing the payment of a cleared row |
| `ACCOUNT_RECONCILED` | Changing `opening_date` / `opening_balance` once any statement exists |
| `ACCOUNT_ARCHIVED` | Existing code, reused for every write |

## Reconciliation caching

- The controller is `@OwnerScopedController('bank')`: GETs are `user-scoped`, every write is
  `@CachePolicy(CacheClass.Never)`, and the class-level `InvalidatesOwner()` clears only the
  caller's own `/bank` (or `/orgs/<id>/bank`) subtree on a 2xx, which refreshes the ledger flags,
  the account detail and the history. No per-account path invalidation is used.
- 400 and 409 bodies are never cached, and a failed write emits no invalidation.
- Navi warms nothing: every reconciliation GET is user-scoped and changes on every tick. The proxy
  needs no change.


## Reconciliation locks on existing routes

- **Transaction PATCH** — when the row is cleared, a body whose `amount` or `date` differs from
  the stored value answers `409 TRANSACTION_CLEARED`; an unchanged value, `description` and
  `notes` pass. Order: `404`, `400`, `ACCOUNT_ARCHIVED`, the payment-generated `403`, then
  `TRANSACTION_CLEARED`. A PATCH that moves a **ticked** row's date past the open statement's
  `statement_date`, or before `opening_date`, unticks it. The write runs under the common lock
  order (account row, statement, transaction rows).
- **Transaction DELETE** — a cleared row answers `409 TRANSACTION_CLEARED`; deleting a ticked row
  is allowed and drops the tick.
- **`reconciliation` field** — on the transaction POST / PATCH responses (account-scoped lookup)
  and on every ledger row: `null`, or `{ id, status, statement_date }`. The ledger query adds it
  with a `LEFT JOIN` on `r.id = t.reconciliation_id AND r.account_id = t.account_id`, outside the
  window subquery so the running-balance window is not widened. The virtual `opening` row never
  carries it.
- **Ledger envelope** — `last_reconciled_date`, the latest finished `statement_date` or `null`,
  from one query served by the `(account_id, statement_date)` index. The frontend derives its
  warning badge from it.
- **Account detail** — `last_reconciliation` and `open_reconciliation_id` (detail only, one lookup
  gated like the list extras, so the list pays nothing).
- **Account PATCH** — once any statement exists, open or finished, an `opening_date` or
  `opening_balance` that differs from the stored value answers `409 ACCOUNT_RECONCILED`, and a
  currency change answers `409 CURRENCY_LOCKED` (not only when transactions exist). The check
  runs under the account row lock. **DELETE** is unchanged: it needs no transactions, so the
  cascade only removes zero-row statements.
- **Payment undos** — all three (debt occurrence, one-off `bills/:id/payment`, provider-bill
  occurrence) answer `409 TRANSACTION_CLEARED` when any linked payment, withdrawal or charge
  transaction is cleared, checked under the same row locks as a finish. A merely ticked linked
  transaction is deleted with its tick. Bill and provider-bill DELETE are unchanged (already `409`
  when paid).
- **Accountant hand-off** — no interaction: the hand-off mark and the cleared marker are
  independent.
- **Caching** — every changed route keeps its class; the reconciliation writes refresh them
  through the owner-prefix invalidation.
