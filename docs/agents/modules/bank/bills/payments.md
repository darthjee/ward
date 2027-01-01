# Bank — Bills → Payments

Part of [Bank — Bills](../bills.md). Paying, skipping and undoing an occurrence, the payment keys, validation and bill history.

## Paying, skipping and undoing

One `bank_bill_payments` row per occurrence:

| Column | Notes |
|---|---|
| `sourceAccountId` | The debt / card / provider (for a bill, its provider); FK, `ON DELETE CASCADE` |
| `providerBillId` | Set for recurring provider bills; indexed FK to `bank_provider_bills`, `ON DELETE CASCADE` |
| `billId` | Set for one-offs; FK to `bank_provider_bills`, `ON DELETE CASCADE` |
| `dueDate` | The **nominal** due date |
| `status` | `paid` \| `skipped` |
| `paidOn` | `paid` only; at most UTC today + 1 day |
| `amount` | `paid` only; > 0 |
| `payingAccountId` | `paid` only; FK, `ON DELETE SET NULL` |
| `paymentTransactionId`, `withdrawalTransactionId`, `chargeTransactionId` | The transactions the payment created; FKs, `ON DELETE SET NULL` |

- Paying twice → 409 `OCCURRENCE_ALREADY_PAID`; two different bills of one provider paid on
  the same date both succeed (see [Payment keys](#payment-keys)).
- No owner columns: the row inherits the owner from its source account.
- **Undo vs. cleared rows** — all three undos (account occurrence, i.e. debt or card, one-off, provider-bill
  occurrence) answer 409 `TRANSACTION_CLEARED` when any linked payment, withdrawal or charge
  transaction is cleared by a finished [reconciliation](../reconciliation/lifecycle-and-locks.md#lock-matrix) statement.
  If a linked transaction is only ticked, the undo deletes it and the tick goes with it. Bill and
  provider-bill DELETE are unchanged: a paid bill is already 409.

### Payment keys

Every payment row falls under exactly one unique key:

| Payments of | Identity | Key |
|---|---|---|
| Debt and credit-card occurrences | `(source_account_id, due_date)` | `UNIQUE (source_account_id, derived_due_date)`, `derived_due_date = IF(bill_id IS NULL AND provider_bill_id IS NULL, due_date, NULL)` |
| Recurring provider bills | `(provider_bill_id, due_date)` | `UNIQUE (provider_bill_id, provider_bill_due_date)`, `provider_bill_due_date = IF(provider_bill_id IS NOT NULL, due_date, NULL)` |
| One-off bills | `(bill_id)` | `UNIQUE (bill_id)` |

- The debt key is **narrowed** to rows with neither bill id; otherwise it would also cover
  recurring provider-bill payments (which keep `bill_id NULL`) and reject two bills of one
  provider paid on the same date.
- **Pitfall** — both generated columns must stay **VIRTUAL** and **unmapped** by the entity
  (TypeORM never writes them): MySQL refuses a STORED generated column over a cascading FK.
  `due_date` remains the real, mapped column.
- The payment writer locks the `ProviderBill` row `FOR UPDATE` and re-checks the payment in the
  same transaction (the unique keys stay the final guard), so the lock is per bill.
- The calendar's payment-map key is `${providerBillId}:${nominal}` for provider bills and
  `${sourceAccountId}:${nominal}` for debts and cards.

**Paid** — the row and its ledger transactions are written in **one DB transaction**; if any
part fails, nothing is saved:

- **debt** — a payment (+) on the debt and a withdrawal (−) on the paying account;
- **credit card** — a payment (+) on the card and a withdrawal (−) on the paying account; no
  charge (the purchases are already on the ledger);
- **provider bill** (recurring or one-off, paid per bill) — a payment (+) on the provider and a withdrawal (−) on the
  paying account, plus, with **"Also record the charge"** (`record_charge`, default `true`), an
  unsent charge (−) on the provider that feeds the [accountant
  hand-off](../provider-expense.md#accountant-hand-off).

The payment (+) and the withdrawal (−) are written as one **linked pair**: a `bank_transfers`
row is created first and both rows carry its `transfer_id` (see [Transfers](../transfers.md)).
The **charge** stays outside the group (`transfer_id` NULL, tied to the payment only through
`chargeTransactionId`): the link is a two-account relation, and the charge has its own
accountant hand-off life cycle. A provider source is allowed here even though manual transfers
exclude it. A linked bill-payment row is `payment_generated = true` with a `transfer`; no
back-reference column exists on `bank_transfers`.

Each of these transactions can be traced back to its source (see
[Transaction traceability](#transaction-traceability)).

They are transactions, dated `paidOn`, described
`"<bill description | account name> — <nominal date>"` (only the label is truncated, by code
points, so the text stays within 255 and the date suffix is kept), and editable later. The paid
amount may differ from the expected one. **No partial payments**: one payment closes the
occurrence.

**Card statements** — paying or skipping needs an active cycle (card not archived,
`show_in_calendar` `true`), a **closed** statement due on `:dueDate`, and either a negative
balance at its closing date or an existing payment row (so a duplicate answers 409); anything
else is a 404. The response's `expected_amount` is computed **before** the write; later reads
recompute it, so a payment dated on or before the closing date can turn it `null` (see
[Statements as bills](../credit-card.md#amount)). The balance is not re-checked inside the write
transaction: the paid amount may differ from the expected one anyway. Undo and history compute
no balance.

**Skipped** — writes only the row, with no amount and no transactions. A skipped occurrence is
neither open nor overdue.

**Undo** — `204`; deletes the row and the transactions it created **that still exist** (a charge
already sent to the accountant included), in one DB transaction, so the occurrence is open or
overdue again. The `bank_transfers` row goes too: the transactions first, then the transfer row
(the FK is `ON DELETE RESTRICT`), then the payment row.

- **Lock order** (shared with the pair-aware edit / delete and unlink): accounts `FOR UPDATE` in
  ascending id, open statements, the `bank_transfers` row `FOR UPDATE`, transaction rows in
  ascending id, the payment row last. A deadlock maps to `409 CONCURRENT_UPDATE`.
- **Backfill** — a data migration linked existing `paid` payments whose payment and withdrawal
  both still exist, were unlinked and mirror each other (`payment = −withdrawal`); anything else
  stays unlinked and behaves as before (edge case 3 in [Bills](../bills.md#edge-cases)).

- No payment → 404.
- A `paid` payment whose source or paying account is archived → 409 `ACCOUNT_ARCHIVED` (unarchive
  first). A skip on an archived source, or a one-off of an archived provider → 404 (the
  occurrence is hidden).
- Undo finds the row with **no schedule check**, so off-schedule payments can still be undone;
  paying keeps the strict 404.

**Check order** on pay / skip: see [Routes — Bank → Bills → Pay, skip and undo](../../../backend/routes/bank/bills.md#pay-skip-and-undo) ([provider bills](../../../backend/routes/bank/provider-bills.md) add the `:dueDate` 404).

Paying a bill as one linked operation is delivered by
[#180](https://github.com/darthjee/ward/issues/180) on the link model of
[Transfers](../transfers.md) (the *Linked transfers* epic, [#86](https://github.com/darthjee/ward/issues/86)).

## Transaction traceability

The only source of truth for the [bill link](../transactions.md#bill-link) is this table: a
transaction is linked when a row references it in `payment_transaction_id`,
`withdrawal_transaction_id` or `charge_transaction_id`. Every transaction a debt or
provider-bill payment creates shows the same source.

| Side | Account of the transaction |
|---|---|
| payment | the payment row's source account |
| withdrawal | the payment row's **paying** account |
| charge (optional, provider bills only) | the payment row's source account |

- The lookup goes from the transaction id to the payment row to its **source** account (for the
  owner and the type); it never assumes the transaction is on that account.
- Recurring and one-off bills are both `bank_provider_bills` rows: the column that is set
  (`provider_bill_id` or `bill_id`) decides the kind.
- "Both ids null" does not mean debt: card statement payments have the same shape, so the source
  account type is checked. Their transactions are `payment_generated` but answer `bill: null`.
- The transaction columns are foreign keys (hence already indexed) but not unique. The
  application never references one transaction from two rows; if it happens, the row with the
  lowest id wins.
- The link's `description` is read live, while a transaction's own `description` is a stored
  snapshot; `due_date` is the row's nominal date, never `paid_on`.
- Lifecycle: see [Transactions → Bill link](../transactions.md#bill-link).

> Folded from spec `docs/agents/specs/per-transaction-bill-link/README.md` by #408.

## Payments and reminders

[Reminders](../bills.md#reminders) never read or write payment rows; their state lives in
`bank_reminder_preferences` and `bank_reminder_deliveries`
([model](../bills.md#preference-and-delivery-model)).

- A paid or skipped occurrence is never reminded.
- A delivery names its occurrence by source account, provider bill (`0` for a debt) and
  **nominal** due date, the same date a payment is keyed by. Paying, skipping or undoing never
  changes a delivery row, so an undone payment does not send a second reminder.

> Folded from spec `docs/agents/specs/bill-reminders/README.md` by #412.

## Validation

- **Path ids** (`:accountId`, `:id`) — the uniform 404, never 403. On the account-level
  occurrence payment and `bill-payments.json` routes, a path account that is neither a debt nor
  a credit card → 404
  (providers use the per-bill routes, and get the same uniform 404 here). A `:dueDate` that is not
  an occurrence (off-schedule, before `billsFrom`, hidden or archived account) → 404.
- **Body account ids** (`provider_account_id`, `paying_account_id`) that are unknown, another
  owner's, in the other context, of the wrong type or an archived paying account (or archived
  provider) → **422 `ACCOUNT_NOT_FOUND`**, one generic body that never says which reason
  applied.
- **Currency** — a visible same-owner account with another currency → **422
  `CURRENCY_MISMATCH`**. This allows no probing: the account is already visible.
- **Payment body** — `status`; for `paid` also `paid_on`, `amount`, `paying_account_id` and
  `record_charge` (providers and one-offs only). Extra fields on a skip, or `record_charge` on a
  debt or card → 400.
- **Calendar range** — see [Routes — Bank → Calendar](../../../backend/routes/bank/calendar.md).

## Bill history

`accounts/:accountId/bill-payments.json` lists the payment rows of a debt or card account, and
`provider-bills/:id/bill-payments.json` those of **one** provider bill, newest due date first,
paginated. Each row says whether it is **off-schedule**: its due date is not a nominal
occurrence of the **current** schedule pattern of that debt or that bill (`due_day`,
`due_month`, frequency, `bills_from`; archived and `show_in_calendar` are ignored, and with no
`due_day` every derived row is off-schedule). For a card it is checked against the current cycle
(`closing_day`, `due_day`, `bills_from`), whatever the balance; a cleared cycle makes every row
off-schedule. Editing one bill never marks another bill's
payments off-schedule.

**Schedule edits after payments** are always allowed. Payments that no longer match are kept,
never deleted: they show as off-schedule in the history, not on the Calendar, and come back if
the schedule changes back. An archived account's (or provider's) history stays readable.

