# Bank — Credit card accounts

A credit card account models a **revolving card**: an `Account` with `type` `credit_card`. It
reuses the common fields, name rule and archive vs delete of [accounts.md](accounts.md) and the
ledger of [transactions.md](transactions.md), and adds the statement cycle settings and the
derived [statements](#statements-as-bills) below.
Part of the [Bank module](../bank.md).

Endpoints: [Routes — Bank → Credit-card object](../../backend/routes/bank/accounts.md#credit-card-object).

## Ledger and sign rules

- The opening balance is always `0`: a non-zero `opening_balance` on create or PATCH is a 400.
- **Purchases** are negative transactions, **payments** and **refunds** positive ones. A positive
  balance (credit in favour) is allowed.
- The balance is the usual computed one over the generic `Transaction` ledger: there is no
  card balance, card transaction entity or card number.

## Fields

The common fields apply. `bankName` is the **issuer**. `account_number` stays the optional,
masked reference of [accounts.md](accounts.md#data-sensitivity-and-ownership): full card
numbers, CVVs, PINs and credentials are never stored.

Card fields, in `bank_credit_card_details` (1:1, `account_id` PK and FK, `ON DELETE CASCADE`,
no owner columns):

| Field | Type | Notes |
|---|---|---|
| `closingDay` | int 1–31, nullable | Day the statement closes |
| `dueDay` | int 1–31, nullable | Day the statement is due |
| `billsFrom` | date, nullable | No statement closing before it is generated |
| `showInCalendar` | boolean, default `true` | |
| `payingAccountId` | nullable FK to a `regular` account, `ON DELETE SET NULL` | Default paying account |

`billsFrom`, `showInCalendar` and `payingAccountId` follow the bill
[schedule fields](bills/provider-bills.md#schedule-fields).

### Rules

- A card always has a details row: a create without a `credit_card` object writes one with both
  days, `bills_from` and the paying account `null`, and `show_in_calendar` `true`.
- `closing_day` and `due_day` are a **pair**: both `null` or both set, checked on the stored
  details with the request merged on top. Clearing both disables the schedule.
- Enabling the schedule with `bills_from` `null` and not sent sets it to UTC today; disabling
  the schedule keeps it, so re-enabling does not bring back old overdue statements.
- Days are stored as sent. Clamping 29–31 to the month's end belongs to statement generation.
- A currency change (only before any transaction) re-checks the stored paying account.
- On an archived card, any `credit_card` field is 409 `ACCOUNT_ARCHIVED` (a malformed field is
  still a 400 first).

## Statements as bills

A card statement is a derived [bill](bills.md) occurrence of the card account
(`OccurrenceKind` `credit_card`): nothing is stored per statement, only the payment or skip in
`bank_bill_payments`. A card produces statements only when `closing_day`, `due_day` and
`bills_from` are set, `show_in_calendar` is `true` and it is not archived.

### Cycle

One period per month (pure helper `card-cycle.ts`):

- **Closing date** — `closing_day`, clamped to the month's last day (29–31).
- **Nominal due date** — the first clamped `due_day` **strictly after** the closing date: the
  same month, otherwise the next one. It is the payment key.
- **Effective due date** — a Saturday or Sunday moves to Monday, as for every bill; the key does
  not move.
- **Start** — `bills_from` guards the **closing** date (not the first due date): no statement
  closing before it exists.
- **Closed only** — a statement is generated once its closing date is before UTC today. A cycle
  still open has no amount, so future months show nothing.
- **Shared due date** — clamping can give two periods the same due date (closing 28, due 30:
  February and March 2027 are both due 30 March). There is one occurrence per due date: the
  later closing wins once it has closed (its cumulative balance includes the earlier one); until
  then the earlier one is shown.
- **Shared payment key** — with closing 28 and due 29, February and March 2027 are both due
  29 March. If February is paid before March closes, the March statement has the same key and
  shows as already paid; any unpaid balance still rolls into the next statement.

### Amount

`expected_amount` is derived from the ledger, with no per-statement snapshot: the balance at the
closing date is `opening_balance` + the transactions dated from `opening_date` through the
closing date. A negative balance is owed (`expected_amount` is its absolute value); a zero or
credit balance produces no occurrence.

- Only transactions dated **after** the closing date leave a statement unchanged. A transaction
  added, edited or deleted with a date on or before it (a backfill included) **does** change
  that statement's amount.
- **Paid or skipped periods stay** — a closed period with a payment row is always emitted and
  addressable, with `expected_amount: null` when its balance is no longer negative (for example
  after a payment dated on or before the closing date, or a backfill). A repeated pay answers
  409, not 404.
- **A payment can shrink its own statement** — a card payment with `paid_on` on or before the
  closing date counts in that statement's closing balance, so later reads of the paid row may show
  a smaller `expected_amount`, or `null`.
- **The balance is revolving** — an unpaid statement is included in the balance of the next one,
  and both stay open, so the Calendar and overdue totals count that debt twice. A late payment
  (dated after a later statement closed) does not reduce the statements already closed.

Paying, skipping and undoing: [Payments](bills/payments.md). A payment writes only the linked
pair (card (+), paying account (−)), never a charge: the purchases are already on the ledger.

## Not implemented yet

- **Frontend** — Cards menu and pages: [#404](https://github.com/darthjee/ward/issues/404).
- **Transfers** — manual transfers and transfer links do not accept card accounts (see
  [transfers.md](transfers.md)).
- **Statement import**, stored statements and partial payments are out of scope.

## Alternatives considered

- **Reusing `debt`** — rejected: cards are revolving and start at zero.
- **A `due_days_after_closing` offset** — rejected: two days of the month are more explicit and
  reuse the date clamping convention.
- **Auto-pay or card payment execution** — rejected: Ward only records ledger effects.
- **A statement table, or snapshots of the amount** — rejected: it would duplicate the ledger.
- **The current balance as `expected_amount`** — rejected: a later payment would change an
  already closed statement.
