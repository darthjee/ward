# Bank — Credit card accounts

A credit card account models a **revolving card**: an `Account` with `type` `credit_card`. It
reuses the common fields, name rule and archive vs delete of [accounts.md](accounts.md) and the
ledger of [transactions.md](transactions.md), and adds only the statement cycle settings below.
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
| `billsFrom` | date, nullable | First date statements count from |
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

## Not implemented yet

- **Statements as bills** — generating statement occurrences, Calendar entries, paying,
  skipping and undoing: [#403](https://github.com/darthjee/ward/issues/403). The intended rule
  is that a statement's due date is the first `due_day` strictly after its closing date.
- **Frontend** — Cards menu and pages: [#404](https://github.com/darthjee/ward/issues/404).
- **Transfers** — manual transfers and transfer links do not accept card accounts (see
  [transfers.md](transfers.md)).

## Alternatives considered

- **Reusing `debt`** — rejected: cards are revolving and start at zero.
- **A `due_days_after_closing` offset** — rejected: two days of the month are more explicit and
  reuse the date clamping convention.
- **Auto-pay or card payment execution** — rejected: Ward only records ledger effects.
