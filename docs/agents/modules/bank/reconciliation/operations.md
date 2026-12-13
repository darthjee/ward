# Bank — Reconciliation — Operations

Part of [Reconciliation](../reconciliation.md). The migration, concurrency and memory.

## Migration

One additive migration: create the table, add the column with its FK and index, and add the
generated `open_key` unique index. There is **no backfill**.

File: `backend/src/database/migrations/20261123120027-bank-create-reconciliations.ts`, class
`BankCreateReconciliations20261123120027`.

**Raw SQL.** The generated column, its unique index and the FK addition are written as raw SQL,
because TypeORM's `getTable` and generated-column helpers hit a `typeorm_metadata` table that the
project never creates. The precedents are `20261108120016-bank-create-accounts.ts` for the
generated column and `20261117120025-bank-expand-provider-bills.ts` for a nullable FK and index
on an existing table.

**`up()`**, in this order:

1. Create `bank_reconciliations` (columns, FK `account_id` to `bank_accounts.id`
   `ON DELETE CASCADE`, index `(account_id, statement_date)`).
2. Raw SQL: add the generated column
   `open_key INT AS (IF(reconciled_at IS NULL, account_id, NULL)) VIRTUAL` and its unique index.
3. Raw SQL on `bank_transactions`: `ADD COLUMN reconciliation_id INT NULL`, the
   `idx_bank_transactions_reconciliation_id` index, and the FK to `bank_reconciliations(id)`
   `ON DELETE SET NULL`.

**`down()`** is reversible, in reverse order: drop the `bank_transactions` FK, then its index, then
the column (each guarded through `information_schema`), then `DROP TABLE IF EXISTS
bank_reconciliations`. **Reconcile data is lost on rollback**: statements and ticks are not
preserved by `down()`.

**Backward compatibility.** Every existing transaction starts uncleared. Existing clients keep
working: the new response fields (`reconciliation`, `last_reconciled_date`,
`last_reconciliation`, `open_reconciliation_id`) are additive and `null` on every existing row,
and the new 409s (`TRANSACTION_CLEARED`, `ACCOUNT_RECONCILED`, the widened `CURRENCY_LOCKED`)
apply only once a statement exists.

## Concurrency

Every reconciliation write, the account PATCH, archive and delete, the transaction PATCH and
DELETE, and the three payment undos run in one DB transaction with the same fixed lock order, so
there is no deadlock between them:

1. the account row, `SELECT … FOR UPDATE` (re-read inside the transaction, `archivedAt`
   rechecked there, and a missing row answers the uniform 404);
2. the statement row, `FOR UPDATE`;
3. the transaction rows, `FOR UPDATE` in ascending id order (including the several rows that
   `undoPayment()` removes).

An unexpected `ER_LOCK_DEADLOCK` maps to a uniform 409 retry-style error with fixed text, never a
500 carrying detail.

- **Two concurrent starts.** The loser hits `ER_DUP_ENTRY` on the unique `open_key`, mapped to 409
  `RECONCILIATION_OPEN`, never a 500. A pre-check keeps the friendly path.
- **Undo vs. start.** The account lock serialises them, and the loser answers 409
  `RECONCILIATION_OPEN`.
- **Tick vs. transaction PATCH or DELETE.** The transaction write locks the row and checks
  `reconciliationId` on current data. PATCH first: the tick then sees the new date and answers 409
  `TRANSACTION_NOT_ELIGIBLE`. Tick first: the PATCH sees a ticked, not cleared, row and succeeds
  (with the auto-untick rule). DELETE first: the tick batch answers 404 and rolls back whole.
- **Finish vs. tick, and finish vs. PATCH or DELETE of a ticked row.** Finish locks the statement
  and then the ticked rows, recomputes the difference under the lock, and sets `reconciled_at`
  with `UPDATE … WHERE reconciled_at IS NULL`, checking the affected rows. A tick after finish
  answers 409 `RECONCILIATION_FINISHED`.
- **Payment undo vs. finish.** The undo rechecks `TRANSACTION_CLEARED` under the same row locks.
- **Account PATCH (`opening_*`, currency) and archive vs. start or tick.** They take the account
  lock and recheck "a statement exists" inside it.

## Memory

The feature adds no meaningful resident memory and a bounded, small per-request footprint. It fits
the 512 MB Render tier.

- **Lazy module.** `ReconciliationsController` is the only resident addition (registered in
  `bank-routes.module.ts`, importing service types only). `ReconciliationService`, its queries and
  `reconciliation-conflicts.ts` load with the rest of `BankModule` on the first bank request.
- **Bulk tick** (at most 50 raw ids, one DB transaction): de-duplicate the ids, one account-scoped
  `SELECT … FOR UPDATE` of narrow columns (`id`, `date`, `amount`, `reconciliation_id`), one bulk
  `UPDATE` for `tick` and one for `untick`, then recompute the statement with the two `SUM`
  queries. No entity hydration of full rows and no per-id query.
- **Ledger page with reconcile data.** The same 50 rows as before, each with one more small
  object, plus one scalar in the envelope. The difference and the balances are computed in SQL.
- **Finish and undo** update one statement row and run the two `SUM`s under lock.
