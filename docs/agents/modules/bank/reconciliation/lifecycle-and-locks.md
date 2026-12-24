# Bank — Reconciliation — Lifecycle and locks

Part of [Reconciliation](../reconciliation.md). The statement lifecycle, the lock matrix and the pair rule for linked transfers.

## Statement lifecycle

| Step | Preconditions | Errors |
|---|---|---|
| Start | Account not archived; no open statement; `statementDate` ≥ `openingDate`, ≤ UTC today + 1 day, and strictly after the latest finished statement | 409 `ACCOUNT_ARCHIVED`, `RECONCILIATION_OPEN`, `RECONCILIATION_OUT_OF_ORDER`; 400 for a date before `openingDate` or later than UTC today + 1 day |
| Edit while open | Statement is `open`; same date rules as start | 409 `RECONCILIATION_FINISHED`, `RECONCILIATION_OUT_OF_ORDER`, `ACCOUNT_ARCHIVED` |
| Tick / untick | Statement is `open`; ticked rows are eligible | 409 `RECONCILIATION_FINISHED`, `TRANSACTION_NOT_ELIGIBLE`, `ACCOUNT_ARCHIVED` |
| Finish | Statement is `open`; difference is 0 | 409 `RECONCILIATION_UNBALANCED`, `RECONCILIATION_FINISHED`, `ACCOUNT_ARCHIVED` |
| Undo | Statement is the latest finished one and no statement is open | 409 `RECONCILIATION_NOT_LATEST`, `RECONCILIATION_OPEN`, `RECONCILIATION_NOT_FINISHED`, `ACCOUNT_ARCHIVED` |
| Cancel | Statement is `open` | 409 `RECONCILIATION_FINISHED`, `ACCOUNT_ARCHIVED` |

- **Editing a finished statement is not allowed:** undo it first.
- **Undo keeps the ticks.** The statement returns to `open` with its rows still linked, and the
  rows unlock.
- **Cancel drops the ticks.** The rows become uncleared again.
- A zero-row statement is allowed, to confirm a period with no activity.
- A statement covers rows dated on or before `statementDate`. Same-day rows not yet posted by the
  bank are simply left unticked; there is no time-of-day handling.
- **Chronology.** Statements are chronological: a new statement date must be strictly after the
  latest finished one, and only the latest finished statement can be undone.

## Lock matrix

| Row state | PATCH `amount` / `date` | PATCH `description` / `notes` / `counterparty` | DELETE | Undo of the generating bill payment (the three payment DELETEs) |
|---|---|---|---|---|
| Uncleared | Allowed | Allowed | Allowed | Allowed |
| Open-ticked | Allowed | Allowed | Allowed (the tick is dropped) | Allowed (the tick is dropped) |
| Cleared | 409 `TRANSACTION_CLEARED` only if the value changes | Allowed | 409 `TRANSACTION_CLEARED` | 409 `TRANSACTION_CLEARED` |

- Sending an unchanged `amount` or `date` on a cleared row is accepted, so forms that send every
  field keep working.
- An edit that moves a ticked row's date past `statementDate`, or before `openingDate`, unticks it.
- No role bypasses the lock, `admin` included. The only way to change a locked field or delete the
  row is to undo the statement first.
- **Opening anchor.** `openingDate` and `openingBalance` are locked once any statement exists,
  open or finished: 409 `ACCOUNT_RECONCILED`. The currency is locked the same way
  (`CURRENCY_LOCKED`). See [Accounts](../accounts.md#statements) and
  [Routes — Bank](../../../backend/routes/bank/reconciliations.md#reconciliation-locks-on-existing-routes).
- The accountant hand-off mark and the cleared marker are independent (see
  [Provider expense](../provider-expense.md)).

### Pair rule (linked transfers)

The matrix above is per row. A row that is one side of a linked
[transfer](../transfers/model.md#pair-rule) adds the **pair rule**: an operation that touches both sides
checks both. A mirrored `amount` edit or a delete-both answers `409 TRANSFER_COUNTERPART_CLEARED`
when the **other** side is cleared (`TRANSACTION_CLEARED` when the edited row itself is), and
`date` / `description` / `notes` / `counterparty` edits check only the edited side. Ticking, unticking, finishing
and undoing a statement are unaffected: each side reconciles against its own account's statement.
No role bypasses it.
