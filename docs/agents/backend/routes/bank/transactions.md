# Routes — Bank → Transactions

[Routes — Bank](../bank.md) holds the base paths, shared rules and minimum role.

| Method | Route | Body | Success | Errors | Cache class |
|---|---|---|---|---|---|
| GET | `<base>/accounts/:accountId/transactions.json?page=N&date_from=&date_to=&q=` | — | `200` ledger envelope | `400` invalid [query](#query-parameters); `404` | `user-scoped` |
| POST | `<base>/accounts/:accountId/transactions.json` | `CreateTransactionDto` | `201` transaction | `400`; `404`; `422 CATEGORY_NOT_FOUND`; `409 ACCOUNT_ARCHIVED` | `never` |
| PATCH | `<base>/accounts/:accountId/transactions/:transactionId.json` | `UpdateTransactionDto` | `200` transaction | `400` (`TRANSFER_DIRECTION_FIXED` on a linked row); `404`; `403`; `422 CATEGORY_NOT_FOUND`; `409 ACCOUNT_ARCHIVED`, `TRANSACTION_CLEARED`, `TRANSFER_COUNTERPART_CLEARED`, `CONCURRENT_UPDATE` (see [Pair-aware errors](#pair-aware-errors)) | `never` |
| DELETE | `<base>/accounts/:accountId/transactions/:transactionId.json` | — | `204` (hard delete) | `404`; `409 ACCOUNT_ARCHIVED`, `TRANSACTION_CLEARED`, `TRANSFER_COUNTERPART_CLEARED`, `CONCURRENT_UPDATE`, `BILL_PAYMENT_TRANSACTION` | `never` |

`CreateTransactionDto`: `date` (required), `amount` (required signed decimal string, non-zero,
validated against the **account's** currency), `description` (required, trimmed, non-blank, at
most 255 characters), `notes` (optional, at most 2000 characters), `counterparty` (optional, at
most 255 characters), `category_id` (optional positive integer or `null`). `UpdateTransactionDto`:
the same fields, all optional. A transaction never moves between accounts.

- **`category_id`** — `null` clears the category, omitted leaves it unchanged. It must be a
  category of the active owner, otherwise `422 CATEGORY_NOT_FOUND` (also for an archived one,
  unless the transaction already has it). Order of checks: `400`, `404`, `403`, this `422`, then
  any `409`. See [Categories → Assignment](../../../modules/bank/categories.md#assignment).

Transaction response: `{ id, date, amount, description, notes, counterparty, category_id, payment_generated, reconciliation, transfer, bill, created_at, updated_at }`.

- **`payment_generated`** — boolean, never `null`: `true` when a bill payment of the same owner
  (joined through its source account, filtered by the owner) references the transaction as its
  payment, withdrawal or charge transaction. Always `false` on create. A PATCH runs the lookup
  once and returns its value (for every role; a `user` editing a `true` one gets the `403`).

- **`bill`** — the bill or debt occurrence whose payment created the transaction, or `null`;
  the key is always present. See [The `bill` field](#the-bill-field).
- **`transfer`** — `null` for an unlinked row, otherwise `{ id, counterpart: {...} }`; see
  [Transfers → The `transfer` field](transfers.md#the-transfer-field). Always `null` on a plain
  create.
- **`sent_to_accountant_at`** — present **only** on a charge (negative amount), a refund
  (positive, `expense`-kind category) or an already-marked row of a `provider_expense` account:
  the ISO timestamp of the accountant hand-off mark, or `null` when unsent. On every other row
  and on every transaction of other account types the key is **absent** (not `null`). The same
  rule applies to the ledger rows (never on the virtual opening row).
- The body never accepts `sent_to_accountant_at` / `sentToAccountantAt` (`400`); the mark is
  set and cleared only by the [hand-off routes](accountant.md). A PATCH keeps the mark, except
  one that flips the amount's sign, or changes the amount or category and leaves the row neither
  a charge nor a refund, which clears it.

## Ledger envelope and pagination

The project's first paginated route; the `pagination` block is the convention for later ones.

```json
{
  "transactions": [ { "id": 7, "date": "2026-11-01", "amount": "-12.50",
                      "description": "…", "notes": null, "counterparty": null,
                      "category_id": null, "payment_generated": false,
                      "reconciliation": null, "transfer": null, "bill": null,
                      "balance": "987.50" } ],
  "opening": { "date": "2026-10-01", "amount": "1000.00", "balance": "1000.00" },
  "last_reconciled_date": null,
  "pagination": { "page": 1, "per_page": 50, "total_pages": 3, "total_count": 120 }
}
```

- 50 rows per page, newest first (within a day, by `id`, newest first).
- Every row carries `category_id` (`null` when unset). Provider-expense charges, refunds and
  already-marked rows also carry `sent_to_accountant_at` (ISO timestamp or `null`); the key is
  absent on every other row and on `opening` (see [Transactions](transactions.md)).
- `payment_generated` (boolean, never `null`) is computed per row inside the ledger query with
  a correlated, owner-scoped `EXISTS` over `bank_bill_payments` (no query per row), with the same
  rule as the transaction response.
- `transfer` is `null` or `{ id, counterpart }` (see [Transfers](transfers.md#the-transfer-field)),
  filled by one batched query per page, not per row.
- `bill` is `null` or the [bill link](#the-bill-field), filled by one batched query over the
  page's `payment_generated` rows (none when there are none), outside the window-function
  subquery. The virtual `opening` row has **no** `bill` key.
- `reconciliation` is `null` (uncleared) or `{ id, status: 'open' | 'finished', statement_date }`;
  `last_reconciled_date` is the latest finished `statement_date` or `null`. See
  [Reconciliation locks on existing routes](reconciliations.md#reconciliation-locks-on-existing-routes).
- `balance` is the running balance, computed with a window function over the account's whole
  ledger before the `LIMIT`, so it is correct across pages.
- `opening` is the virtual opening row (`opening_balance` − SUM(transactions dated before
  `opening_date`); its `balance` equals its `amount`). It is set only on the last page and is
  `null` on every other page.
- `page` defaults to `1`; a non-numeric or `< 1` page → `400`. A page past the last answers
  `transactions: []` and `opening: null` with the same metadata. `total_pages` is at least 1, so
  an empty ledger has one page holding the opening row.

### Query parameters

All optional.

| Parameter | Rule |
|---|---|
| `page` | Positive integer, default `1` |
| `date_from` | `YYYY-MM-DD`, first day included |
| `date_to` | `YYYY-MM-DD`, last day included; may equal `date_from`, not be before it |
| `q` | Trimmed, at most 255 code points; blank means no text filter |

- `q` is literal text contained in `description`, `notes` or `counterparty` (`%` and `_` are not
  wildcards). Case follows the column collation: under the MySQL 8 default it is both case- and
  accent-insensitive.
- Filters combine with AND.
- Unknown, repeated and array parameters, a malformed or empty date, a reversed range and a `q`
  that is too long answer `400`, before any account data is read. A non-member of the
  organization still gets `404`.
- Filtering happens before pagination: `total_count` and `total_pages` count only matching rows.
- `balance` stays the account balance, computed over the whole ledger including hidden rows.
- `opening` stays account-wide: it is on the last filtered page (page 1 when nothing matches),
  whatever the filter, and is not counted as a match. `last_reconciled_date` is not filtered.

## The `bill` field

```json
"bill": null
"bill": { "kind": "provider_bill", "id": 31, "description": "Internet", "due_date": "2026-11-08" }
```

A read-only value derived from `bank_bill_payments`: a transaction is linked when a payment row
references it as its payment, withdrawal or charge transaction. Every side of one payment shows
the same source.

| Field | Type | Rule |
|---|---|---|
| `kind` | `"provider_bill"` \| `"bill"` \| `"debt"` | See the resolution table below |
| `id` | integer | ProviderBill id, or debt account id |
| `description` | string | **Live** bill description or debt account name (a rename shows on the next read) |
| `due_date` | `YYYY-MM-DD` | The payment row's **nominal** due date, never `paid_on` |

The first matching line wins; if several payment rows reference one transaction, the lowest
payment id is used.

| Payment row | Source account type | Result |
|---|---|---|
| `provider_bill_id` set (recurring) | `provider_expense` | `provider_bill` |
| `bill_id` set (one-off) | `provider_expense` | `bill` |
| both null | `debt` | `debt` |
| anything else (card statements included) | | `null` |

The ProviderBill must belong to the payment's source account, otherwise the result is `null`.

| Route | `bill` |
|---|---|
| Ledger GET | object or `null` on rows; absent on `opening` |
| Create (there is no single-transaction GET) | always `null` |
| PATCH | object or `null` |
| `transfers.json` and the transfer link (both sides) | always `null` |

DELETE and unlink (`204`), reconciliations, the accountant charges list, the calendar,
occurrences, `bills.json` and bill history are unchanged. The `bill: { id, description }` key of
the calendar and occurrence responses is unrelated. A non-null `bill` implies
`payment_generated: true`, not the reverse. Request bodies reject `bill` (`400`).

**Ownership and queries** — the owner is inherited through the payment's source account, filtered
by the request's owner, so another owner's payment row never produces a link. In an organization,
every member who can read the ledger sees it; roles, `403` and `404` are unchanged. The value
holds only the kind, id, description or account name and nominal due date: no owner id, account
number, tax id or credential. Personal context: only the owner sees it; global admins get no
implicit organization access; an organization `user` still gets `403` on a PATCH of a
payment-generated row. A PATCH runs one lookup (only for a payment-generated row) and a ledger
page one batched lookup, never one per row. Page size, balances and filters are unchanged. No new
cache class: the ledger stays `user-scoped`, writes stay `never` and invalidate the owner's
prefix (so a rename or undo leaves no stale data), with no proxy rule or Navi warm-up change.

> Folded from spec `docs/agents/specs/per-transaction-bill-link/README.md` by #408.

## Pair-aware errors

A row with a `transfer` (a linked transfer or a bill-payment pair) is edited and deleted through
the routes above, and the rules apply to the **pair**; rows without a `transfer` are unchanged.
Rules and lock order: [Bank — Transfers](../../../modules/bank/transfers/operations.md#edit-and-delete).

| Route | Case | Response |
|---|---|---|
| PATCH | `amount` flips the sign of a linked row | `400 TRANSFER_DIRECTION_FIXED` |
| PATCH | `amount` is zero on a linked row | `400 VALIDATION_FAILED` |
| PATCH | the edited row is cleared and `amount` / `date` changes | `409 TRANSACTION_CLEARED` (the edited side wins) |
| PATCH | mirrored `amount` change while the **counterpart** is cleared | `409 TRANSFER_COUNTERPART_CLEARED` |
| PATCH | mirrored `amount` change while either account is archived | `409 ACCOUNT_ARCHIVED` |
| DELETE | either side cleared | `409 TRANSACTION_CLEARED` (edited side) or `TRANSFER_COUNTERPART_CLEARED` (counterpart) |
| DELETE | either account archived | `409 ACCOUNT_ARCHIVED` |
| DELETE | a bill-payment pair | `409 BILL_PAYMENT_TRANSACTION` (undo the payment from the bill) |
| both | deadlock / lock timeout, or the pair changed under the locks | `409 CONCURRENT_UPDATE` |

- `amount` is **mirrored**: the counterpart gets `-amount`. `date`, `description` and `notes`
  are independent per side. An unchanged `amount` is not a pair edit.
- `DELETE` removes **both** transactions and the `bank_transfers` row; it still needs `admin`.
