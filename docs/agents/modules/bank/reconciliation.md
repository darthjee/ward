# Bank — Reconciliation

Statement checkpoints, cleared transactions and their lock, for every account type of the
[bank module](../bank.md).

The routes are in [Routes — Bank](../../backend/routes/bank/reconciliations.md) and the UI is in
[Bank — UI](ui/reconciliation.md). This page is the overview; the model and the rules behind them
are in the [sub-docs](#sub-docs).

## Overview

The opening balance of an account is an anchor, so backfilling never changes balances from the
anchor onward. The known trade-off: a wrongly backfilled transaction is **silently absorbed**
into the history before the anchor instead of surfacing as a mismatch against the bank statement.
Ward also needs a way to record that the ledger agreed with the bank at a given date, so rows
that were already checked are protected from later edits or deletes.

Each account has **statement checkpoints** (statement date and statement balance). The user ticks
the ledger rows that appear on the bank statement, and Ward shows the **difference** live.
Finishing is allowed only at difference 0. It marks the ticked rows as **cleared**, and cleared
rows have `amount` and `date` locked and cannot be deleted. The latest finished statement can be
undone.

Balances stay computed from the ledger and the opening anchor, as in
[Transactions — Balance](transactions.md#balance).

## Sub-docs

| Page | Contents |
|---|---|
| [Model](reconciliation/model.md) | The `Reconciliation` entity and `bank_reconciliations` columns, formulas, queries and indexes |
| [Lifecycle and locks](reconciliation/lifecycle-and-locks.md) | Statement lifecycle (start, edit, tick, finish, undo, cancel), the lock matrix, the pair rule for linked transfers |
| [Operations](reconciliation/operations.md) | Migration, concurrency, memory |
| [Decisions](reconciliation/decisions.md) | Product decisions, alternatives considered, deferred work |

## Data sensitivity and ownership

| Topic | Decision |
|---|---|
| Roles | Start, edit statement, tick and finish need `user` (everyday writes). Cancel (a DELETE) and undo need `admin`, like every DELETE and payment undo. GETs are open to every member. Each write route declares `@MinOrgRole`. Finish stays `user`: it only works at difference 0, and undo is the sanctioned `admin` way out of the lock it creates. The locks are 409s checked after the role 403, so no role bypasses them |
| Ownership | Statements inherit the owner through their account and never store an owner column. Every route resolves the account owner-scoped first: a uniform 404 for a foreign, wrong-context or non-member id, and global `is_admin` gets no bypass. Every statement lookup is by `{ id, accountId }`, so a statement of a sibling account answers the same 404 as an unknown id, never a 409. A ticks body may only name transactions of the same account (one account-scoped query); any miss answers 404 and rejects the whole batch. No 404 or 409 message names an id |
| Response fields | Every new field is derived from the caller's own, owner-scoped account and carries no owner, user or member field. The ledger-row `reconciliation` comes from a `LEFT JOIN` on `r.id = t.reconciliation_id AND r.account_id = t.account_id`, and the cleared-balance `SUM` is scoped the same way |
| Account payload | `last_reconciliation` and `open_reconciliation_id` are on the account **detail only**, not on the list: no list UI reads them, and `statement_balance` is financial data that nothing on the list needs |
| Data sensitivity | Statement balances are financial data. Bodies are never logged, and TypeORM query or parameter logging must stay off on these routes. All new 409 messages are fixed static text: they never carry a balance, difference, sum, date, id or count. 400 messages never echo the offending value |
| Cache | No route is `public`. GETs are `user-scoped`, writes are `never` with `InvalidatesOwner()`. Navi warms nothing. See [Routes — Bank](../../backend/routes/bank/reconciliations.md#reconciliation-caching) |

### Input bounds

- **Ticks body** (`tick` and `untick`): reuses the `MarkChargesDto` pattern: `@IsArray()`,
  `@ArrayMaxSize(50)`, and `@IsInt({ each })`, `@Min(1, { each })`, `@Max(MAX_ID, { each })`. Each
  array is optional and defaults to `[]`. A malformed id inside the body is a **400** through
  `@StrictBody()`, not `parseId`'s 404. A non-array or non-integer value, and any extra field, is
  a 400.
  - **Duplicates** inside one array are accepted and de-duplicated by the service. The cap of 50
    applies to the raw array length, before de-duplication.
  - `tick` and `untick` must be disjoint, checked after de-duplication, and at least one must be
    non-empty after it. Both violations are a 400 with a fixed message.
  - `untick` only affects rows linked to **this** open statement. An id that is unlinked, or
    linked to a finished statement, is a no-op, so an untick can never unclear a cleared row.
- **Statement date** (POST and PATCH): reuses `IsLedgerDate` / `isAllowedLedgerDate`
  (`backend/src/bank/ledger-date.ts`): a real calendar day, at most **UTC today + 1 day**. The UI
  `max` of today is a UX default only: the server is the authority.
  - The lower bound `statement_date >= opening_date` (inclusive) is a 400 in the
    account-dependent step, with a fixed message that echoes no value.
  - The chronology rule, strictly after the latest finished `statement_date`, is a 409
    `RECONCILIATION_OUT_OF_ORDER`. A date that breaks both rules answers the 400 first. On PATCH
    of an open statement the comparison is against finished statements only.
- **Statement balance**: a signed decimal string, parsed against the account currency with no
  non-zero requirement. The bound is `|value| <= 10¹³` minor units on the **absolute value**.
  Negative values (overdrafts and debts) and zero (a zero-row statement) are allowed. The decimal
  places must match the currency exponent, and strings over 32 characters are rejected.
  `difference` is computed as a `BigInt`, never a `Number`.
- **Mass assignment**: `account_id`, `status`, `reconciled_at`, `reconciliation_id` and
  `reconciliation` in any body answer 400 (`@StrictBody()` whitelist).

## Mismatch surfacing

None beyond the reconcile-mode difference bar and the ledger warning badge. There is no
account-list indicator and no notifications. `last_reconciliation` and `open_reconciliation_id`
stay off the list payload.
