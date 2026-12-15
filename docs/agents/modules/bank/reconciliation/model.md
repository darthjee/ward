# Bank — Reconciliation — Model

Part of [Reconciliation](../reconciliation.md). The `Reconciliation` entity, the `Transaction` change, the formulas and their queries and indexes.

## Reconciliation entity

Table `bank_reconciliations`, entity file `backend/src/bank/entities/reconciliation.entity.ts`.
It follows the plain-column style of the `BillPayment` entity (`bill-payment.entity.ts`): no
TypeORM relations, and the real FKs are declared in the migration.

| Field | Type | Notes |
|---|---|---|
| `id` | int PK | |
| `accountId` | int, FK `bank_accounts.id` `ON DELETE CASCADE` | Inherits the owner through the account and never stores one. The cascade lets an account with no transactions but with a zero-row statement still be hard-deleted |
| `statementDate` | `DATE` | At least `openingDate`, at most UTC today + 1 day, strictly after the latest finished statement's date |
| `statementBalance` | `BIGINT` minor units | In the account currency; a decimal string in the API, signed, zero allowed, `\|value\| ≤ 10¹³` minor units on the absolute value |
| `reconciledAt` | nullable `DATETIME` | `NULL` means `open`, a value means `finished`; undo sets it back to `NULL` |
| `createdAt` / `updatedAt` | | |

- **State is derived from `reconciledAt`**, so there is no separate status column. Undo is a pure
  state change, and two columns that could disagree are avoided. (`BillPayment` uses a `status`
  varchar because its two states carry different columns; this entity does not.) The API still
  exposes `status: 'open' | 'finished'`.
- **One open statement per account, enforced in the DB**: a generated column
  `open_key = IF(reconciled_at IS NULL, account_id, NULL)` with a unique index. This mirrors
  `active_name_key` in [Accounts — Name uniqueness](../accounts.md#name-uniqueness). Starting a
  second statement races into the index and answers 409 `RECONCILIATION_OPEN`.
- **Index** `(account_id, statement_date)` serves the latest-finished lookup, the history order
  and the chronology check.

**`Transaction` change.** A nullable `reconciliationId` (`reconciliation_id`), FK to
`bank_reconciliations.id` `ON DELETE SET NULL` (cancelling an open statement drops its ticks),
plus an index `(reconciliation_id)`.

- **Ticked** — the row is linked to the account's `open` statement.
- **Cleared** — the row is linked to a `finished` statement.
- **Uncleared** — the column is `NULL`.
- The column is never accepted in a transaction body: it joins the list of fields that answer 400
  (`reconciliation_id` and `reconciliation`).

**Eligibility to tick.** The row belongs to the statement's account, is dated at least
`openingDate` and at most `statementDate`, and is not cleared by another statement. Moving
`statementDate` earlier unlinks the ticked rows that now fall after it, in the same DB
transaction.

## Formulas

Computed, never stored (checkpoint anchors were rejected, see
[Alternatives considered](decisions.md#alternatives-considered)):

- **cleared balance** = `openingBalance` + SUM(amount of rows dated on or after `openingDate`
  linked to any finished statement of the account);
- **ticked sum** = SUM(amount of rows linked to the open statement);
- **difference** = `statementBalance` − (cleared balance + ticked sum).

The queries live in `AccountBalancesQuery` (`backend/src/bank/accounts/account-balances.query.ts`), next to
`currentBalance()`, and in `reconciliation.query.ts`.

### Queries and indexes

Each computed value is one indexed `SUM` or `COUNT`, never in-memory work over rows. No numeric
latency target is set.

| Value | Query | Index | Cost |
|---|---|---|---|
| Cleared balance | The `currentBalance()` shape (`SUM(t.amount)` with `WHERE t.account_id = :account AND t.date >= a.opening_date`), plus `INNER JOIN bank_reconciliations r ON r.id = t.reconciliation_id AND r.account_id = t.account_id AND r.reconciled_at IS NOT NULL` | `idx_bank_transactions_account_id_date_id` `(account_id, date, id)` serves the range; each join is a PK lookup on `bank_reconciliations` | The account's whole ledger in the worst case, the same as `currentBalance()` |
| Ticked sum | `SUM(t.amount) WHERE t.reconciliation_id = :open AND t.account_id = :account` | `(reconciliation_id)` | Proportional to the ticked rows, not to the ledger size |
| Difference | Computed in the service as a `BigInt` from the two `SUM` strings, never a `Number` | none | Constant |
| `transaction_count` (statement and history rows) | `COUNT(*)` grouped by `reconciliation_id`; the history page runs one grouped query for its at most 50 statement ids, never one query per row | `(reconciliation_id)` | Proportional to the rows of those statements |
| Latest finished statement, chronology check, history order | `bank_reconciliations` by `account_id`, ordered by `statement_date` | `(account_id, statement_date)` | Bounded by the statements of one account |
| One open statement and the start race | The unique `open_key` | `open_key` | Constant |

- `open_key` holds an `INT`, not a string, so unlike `active_name_key` it needs no collation.
- The ledger query adds the statement to each row with a `LEFT JOIN` placed **outside** the window
  subquery, on the at most 50 limited rows, so the whole-ledger window `SUM` of the running
  balance is not widened. See
  [Routes — Bank](../../../backend/routes/bank/reconciliations.md#reconciliation-locks-on-existing-routes).

**Debt sign.** `statementBalance` is stored signed like the ledger. On a debt the statement shows
the positive amount owed, so the UI negates it (as it does for the opening balance) and the API
always takes and returns the signed value.
