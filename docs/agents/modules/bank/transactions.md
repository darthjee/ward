# Bank — Transactions

The **ledger** every account carries, how its **balance** is obtained, the `Transaction`
entity, **currency** handling and the bank **settings**. Part of the
[Bank module](../bank.md); the account fields and rules are in [accounts.md](accounts.md).

Endpoints: [Routes — Bank → Transactions](../../backend/routes/bank/transactions.md) and
[Settings](../../backend/routes/bank.md#settings).

## Ledger

- Every account type carries the same ledger: an opening anchor plus `Transaction` rows. Each
  type gives the sign its own meaning (see [debt.md](debt.md),
  [investment.md](investment.md), [provider-expense.md](provider-expense.md)).
- Transactions belong to one account and inherit its owner; they never store a copy.
- **Order** — newest first; within a day by `id`, newest first; no manual reordering. The
  virtual opening row is always the oldest row.
- **Pagination** — 50 rows per page with a `pagination` block (`page`, `per_page`,
  `total_pages`, `total_count`). The ledger was the project's first paginated route, and its
  block is the convention for later ones (bills, bill history).
- **Running balance** — computed per row with a MySQL 8 window function over the account's
  whole ledger **before** the `LIMIT`, so it stays correct across pages.

- **Filtering** — the ledger API takes an inclusive date range and a text search over
  `description`, `notes` and `counterparty`, combined with AND. Filters choose the rows shown and
  counted, never the balances: each row keeps its balance over the whole ledger, and the virtual
  opening row stays account-wide, on the last filtered page. See
  [Query parameters](../../backend/routes/bank/transactions.md#query-parameters).

The frontend controls are the filter bar of the shared account detail page; see
[Shared pages](ui.md#shared-pages).

### Roles

In an organization (see [Organizations → Roles](../auth/organizations.md#roles)):

- creating and editing a transaction need `user`; deleting one needs `admin`;
- editing a **payment-generated transaction** (one a bill payment created as its payment,
  withdrawal or charge transaction) needs `admin`. This depends on the record, so
  `TransactionService` checks it, not the route decorator; a `user` gets the uniform `403`;
- a **linked bill-payment row** (payment-generated with a `transfer`, i.e. the payment and
  withdrawal of a paid bill) follows the pair rules of [Transfers](transfers.md), plus: `DELETE`
  of either row is `409 BILL_PAYMENT_TRANSACTION` ("Undo the payment from the bill instead"),
  checked before the cleared / archived 409s; a mirrored amount edit also updates
  `bank_bill_payments.amount` in the same DB transaction (the payment's `paid_on` and the
  charge are untouched). The charge row stays outside the group and keeps its own edit / delete
  rules. A `user` editing a payment-generated row gets the 403 before any 409;
- every transaction in a response (ledger rows, create and update) carries
  `payment_generated: boolean`, owner-scoped; the UI hides Edit on such a row from a `user`.

## Balance

- **Balances are computed, never stored** — derived in SQL on read.
- **Current balance** = `openingBalance` + SUM(transactions dated on or after `openingDate`).
- The account list gets every balance from one `SUM … GROUP BY account_id` query (no N+1).
- A stored or cached balance is only a possible future optimisation.

### Opening balance anchor

The opening balance is an **anchor**, not an amount: the user records a known fact, "at the
start of `openingDate` the balance was `openingBalance`" (start of day, before any transaction
dated that day).

- Stored as two fields on `Account`, `openingDate` (`DATE`) and `openingBalance` (integer minor
  units). Set on create, edited through the account `PATCH`, never deletable: exactly one per
  account by construction.
- The ledger renders a **virtual opening row**, always the oldest row whatever its date, with
  the derived amount `openingBalance − SUM(transactions dated before openingDate)`. It is
  returned as `opening` on the last ledger page only.
- So **backfilling never changes balances from the anchor onward**; only the history before it
  adjusts, with no bookkeeping on writes.

Example: an account is started with an anchor of 10,000 on 1 Nov. October is then backfilled
(+15,000, −10,000). The opening row becomes 5,000, the ledger reads 5,000 → 20,000 → 10,000,
and the balance on 1 Nov is still 10,000.

**Known trade-off** — a wrongly backfilled transaction is silently absorbed into the history
before the anchor, instead of surfacing as a mismatch against the bank statement. Matching the
ledger against a bank statement is [reconciliation](reconciliation.md): once any statement exists
for the account, `openingDate` and `openingBalance` are locked (409 `ACCOUNT_RECONCILED`; see
[Lock matrix](reconciliation/lifecycle-and-locks.md#lock-matrix)).

### Future-dated transactions

Not allowed: a transaction date may be at most **UTC today + 1 day**, so each account has a
single balance. "What's coming" is covered by [bills](bills.md). A current vs projected balance
is the *Projected balance* epic ([#104](https://github.com/darthjee/ward/issues/104)); allowing
future-dated transactions later needs no data migration.

## Transaction entity

`Transaction` (`bank_transactions`):

| Field | Required | Editable | Notes |
|---|---|---|---|
| `id` | — | — | |
| `accountId` | yes | no | From the URL; a transaction never moves between accounts |
| `date` | yes | yes | `DATE`, at most UTC today + 1 day |
| `amount` | yes | yes | Signed: positive = money in, negative = money out; zero rejected |
| `description` | yes | yes | Trimmed, non-blank, at most 255 characters |
| `notes` | no | yes | At most 2000 characters |
| `counterparty` | no | yes | Trimmed, blank → `null`, at most 255 characters |
| `reconciliationId` | no | no | Nullable FK to `bank_reconciliations`: `NULL` is uncleared, an open statement means ticked, a finished one means cleared. Set only by the [reconciliation](reconciliation/model.md#reconciliation-entity) routes, never by a transaction body |
| `sentToAccountantAt` | no | no | Nullable `DATETIME`, provider-expense charges and refunds only, set and cleared by the [accountant hand-off](provider-expense.md#accountant-hand-off); the `sent_to_accountant_at` key is absent, not `null`, on every other transaction and ledger row without a mark |
| `createdAt` / `updatedAt` | — | — | |

- **Cleared rows are locked** — a row linked to a finished [reconciliation](reconciliation.md)
  statement keeps `description` and `notes` editable, while changing `amount` or `date`, or
  deleting it, answers 409 `TRANSACTION_CLEARED` (no role bypasses it; undo the statement
  first). Other rows are editable and hard-deletable. Deleting a ticked row drops its tick, and a
  date moved outside the open statement's range unticks it. See the
  [Lock matrix](reconciliation/lifecycle-and-locks.md#lock-matrix). Responses and ledger rows carry `reconciliation`
  (`null` or `{ id, status, statement_date }`).
- An **archived account's** transactions are read-only: create, edit and delete answer 409
  `ACCOUNT_ARCHIVED`.
- **No `kind` column** — the sign and the description say what a transaction is (payment,
  interest, yield, charge). The type shortcuts in the UI only pre-fill an ordinary transaction.
- Bodies never accept `accountId`, owner fields, `sentToAccountantAt` or computed fields
  (`balance`); unknown fields → 400.
- **Index** `bank_transactions (account_id, date, id)` serves the ledger order, the running
  balance, the derived opening and the balance.

A row can be one side of a **linked transfer** (`transfer_id`, exposed as the `transfer` field of
responses and ledger rows): its amount is then mirrored, deleting it deletes both sides, and the
pair rule extends the lock matrix. See [Transfers](transfers.md).

Receipts on transactions are the *Receipts / attachments* epic
([#96](https://github.com/darthjee/ward/issues/96)).

## Bill link

A transaction created by a [bill payment](bills/payments.md) can be traced back to the bill or
debt occurrence that produced it, as `bill` on responses and ledger rows
([contract](../../backend/routes/bank/transactions.md#the-bill-field)). The source kinds are
`provider_bill`, `bill` and `debt`.

- **Derived and read-only** — computed on read from `bank_bill_payments`, looked up by
  transaction id in its `payment_transaction_id`, `withdrawal_transaction_id` and
  `charge_transaction_id` columns. No column on `bank_transactions`, no join table, no migration,
  backfill, new index, module, route or event, and no manual assignment or unassignment.
- No ledger filter or search by bill, no bill sub-ledger (one ledger and one balance per
  account), and no `bill` object on the accountant charges list.
- Every side of a payment (payment, withdrawal, optional charge) shows the same source. The
  lookup goes from the transaction to the payment's **source** account, which need not be the
  transaction's account (a withdrawal lives on the paying account).
- Hand-entered transactions are never linked retroactively. Credit-card statement payments have
  no link (`bill: null`); see [Deferred](#deferred).
- The owner is inherited through the payment's source account, so another owner's payment row
  never produces a link (see
  [Ownership and queries](../../backend/routes/bank/transactions.md#the-bill-field)).

The link follows the payment rows; no write, lock or status code changes because of it:

| Event | Effect |
|---|---|
| Pay an occurrence | All created transactions show the source |
| Skip | No transactions, so no link |
| Edit a transaction | Source and `due_date` stay; a linked pair still mirrors the amount |
| Delete a charge, or an unlinked legacy row | The other sides keep the link |
| Delete a linked bill-payment pair | `409 BILL_PAYMENT_TRANSACTION` |
| Undo | Payment row and surviving transactions are removed together; the existing `409` cases apply |
| Reconciliation (tick, finish, undo) | No effect; a cleared row keeps `bill` |
| Transfer link / unlink | Refused on payment-generated rows |
| Accountant mark / unmark | No effect; a charge can have both `bill` and `sent_to_accountant_at` |
| Rename a bill or a debt | `description` shows the new value |
| Schedule edit of a recurring bill or a debt | Paid rows keep their nominal `due_date` |
| Due date edit of a one-off bill | `due_date` follows (the payment row is updated) |
| Account archive | Nothing is rewritten; the link stays readable |
| Delete a bill with a paid row, or an account with transactions | `409` |
| Source deletion that cascades the payment row | A surviving transaction becomes ordinary (`bill: null`) |

A payment row cannot point at a missing source (the source account and bill foreign keys
cascade), and a paid row whose transaction ids are all `null` projects nothing.

> Folded from spec `docs/agents/specs/per-transaction-bill-link/README.md` by #408.

## Currency

- **One currency per account**, an ISO 4217 code chosen at creation; transactions carry none of
  their own. A purchase in another currency is entered at the amount that left the account.
- **Editable only while the account has no transactions**; afterwards a change answers 409
  `CURRENCY_LOCKED` (create a new account instead). A change before any transaction keeps the
  decimal value of the opening balance and of the type's stored amounts (instalment, expected
  amount), and answers 400 when one can't be represented in the new exponent.
- **Supported list** — the full ISO 4217 list from `Intl.supportedValuesOf('currency')`; no
  table to maintain.
- **Default** — `BANK_DEFAULT_CURRENCY` (default `BRL`), validated at boot as a supported code
  (see [Environment Variables](../../environment-variables.md)). It applies when a create
  omits `currency` and pre-fills the create forms through [`settings.json`](#settings).
- **Integer minor units** — amounts are stored as `BIGINT` in the currency's own exponent
  (BRL/USD 2, JPY 0, BHD 3, from `Intl.NumberFormat`). No floats.
- **Decimal strings in the API** — for example `"-1234.56"`, `"500"` for JPY. More decimals than
  the currency allows → 400.
- **Bound** — `|amount|` at most 10¹³ minor units; larger → 400.
- **No conversion** — aggregates across accounts are grouped per currency, never summed. Showing
  totals across currencies is the *Currency conversion* epic
  ([#88](https://github.com/darthjee/ward/issues/88)).

## Categories

A transaction has at most one [category](categories.md), in the nullable
`bank_transactions.category_id` column, assignable on any account type and never backfilled. The
API accepts and returns it as `category_id`; the rules are in
[Categories → Assignment](categories.md#assignment). On a provider-expense account the category's
kind tells a [refund](provider-expense.md#refunds) apart from a payment.

## Settings

`GET <base>/settings.json` answers `{ "default_currency": "BRL" }` from
`BANK_DEFAULT_CURRENCY`, with the same value under both prefixes. It stays owner-scoped (a
non-member `:orgId` → 404) rather than public, so every bank route follows the ownership
contract with no exception. It reads the resident config and does not load the lazy module.

## Alternatives considered

- **Stored balance** — rejected in favour of a computed balance.
- **Opening as a real transaction row** — rejected in favour of anchor fields on `Account`.
- **`DECIMAL` amounts** — rejected in favour of integer minor units.
- **Curated currency list** — rejected in favour of the full ISO list from `Intl`.
- **Modal or separate-page transaction entry** — rejected in favour of inline entry in the
  ledger.
- **Public settings route** — rejected in favour of an owner-scoped `settings.json`.

## Deferred

- Statement import (reconciliation): [#175](https://github.com/darthjee/ward/issues/175)
- Recurring / scheduled transfers: [#228](https://github.com/darthjee/ward/issues/228)
- Payee catalogue, search and analytics by counterparty: [#87](https://github.com/darthjee/ward/issues/87)
- Currency conversion: [#88](https://github.com/darthjee/ward/issues/88)
- Transaction categories: [#89](https://github.com/darthjee/ward/issues/89)
- Ledger filters: [#90](https://github.com/darthjee/ward/issues/90)
- Projected balance: [#104](https://github.com/darthjee/ward/issues/104)
- Bill link for credit-card statement payments (no epic yet): their two transactions are
  payment rows too but answer `bill: null`. It has to decide the kind name (the calendar uses
  `credit_card`), the `id` and `description` (the card account) and the client route, keeping
  the derived, read-only [bill link](#bill-link) and the join on the source account type.
