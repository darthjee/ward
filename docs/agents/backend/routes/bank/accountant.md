# Routes — Bank → Accountant hand-off

[Routes — Bank](../bank.md) holds the base paths, shared rules and minimum role.

Served by `AccountantController`, delegating to the lazy `AccountantService`; the rules are in
[Bank — Provider-expense accounts → Accountant hand-off](../../../modules/bank/provider-expense.md#accountant-hand-off). There is no CSV route: the CSV is built client-side from the preview.

| Method | Route | Body | Success | Errors | Cache class |
|---|---|---|---|---|---|
| GET | `<base>/accountant/charges.json?from=&to=&include_sent=false` | — | `200 { charges: [...] }` | `400 VALIDATION_FAILED`; `404` non-member `:orgId` | `user-scoped` |
| POST | `<base>/accountant/mark-sent.json` | `{ "transaction_ids": [...] }` | `200 { charges: [...] }` | `400 VALIDATION_FAILED`; `404` | `never` |
| POST | `<base>/accountant/mark-unsent.json` | `{ "transaction_ids": [...] }` | `200 { charges: [...] }` | `400 VALIDATION_FAILED`; `404` | `never` |

## Preview

Lists the **charges** (negative amounts) and **refunds** (positive amounts with an
`expense`-kind category, archived or not; never payments) of every `for_accountant`
provider-expense account of the active owner (archived accounts included, rows dated before
`opening_date` included) dated in `[from, to]`, ordered by date then id.

- **`from` / `to`** — required `YYYY-MM-DD` dates, each not after UTC today + 1 day; `from`
  after `to` → `400`; `from == to` (one day) is allowed; `to − from` at most **366** days.
- **`include_sent`** — optional `true` / `false` (default `false`: unsent rows only); any
  other value → `400`.
- A repeated parameter → `400`; unknown parameters are ignored.
- **Cap** — more than **1000** rows (refunds included) → `400` ("narrow the range"), never a partial list. An
  empty range answers `{ "charges": [] }`.

```json
{
  "charges": [
    {
      "id": 7, "date": "2026-10-05", "description": "Charge", "amount": "-129.90",
      "sent_to_accountant_at": null,
      "account": { "id": 12, "name": "Vivo Fibra", "bank_name": "Vivo",
                   "provider_tax_id": "02.558.157/0001-62", "currency": "BRL" }
    }
  ]
}
```

The envelope key is `charges` for refunds too; a refund's `amount` is positive.

`amount` is in the row's own currency exponent (currencies may be mixed); `account` carries only
those five fields (no owner fields, no `account_number`, no balance).

## Mark sent / unsent

- **Body** (`@StrictBody()`) — `transaction_ids`: 1 to **1000** positive integers; an empty
  list, more than 1000 ids, a non-positive-integer entry or any other field → `400`. Duplicates
  are de-duplicated.
- **All-or-nothing** — the ids are resolved in one owner-scoped query that locks their
  `bank_transactions` rows (`SELECT … FOR UPDATE OF t`) inside one DB transaction:
  - any unknown, other owner's or wrong-context id → the uniform `404` (checked first, so a
    request mixing `404` and `400` ids answers `404`);
  - `mark-sent`: accepts charges and refunds; a payment, a row of a `for_accountant`-off account
    or any transaction of another account type → `400 VALIDATION_FAILED` naming the rejected ids
    (e.g. "transactions 7, 9 are not hand-off charges");
  - `mark-unsent`: accepts charges, refunds and any already-marked row; an unmarked payment or
    another account type → `400`; rows of a `for_accountant`-off account can still be un-marked;
  - nothing is stamped or cleared on any error.
- **Archived accounts** — marking is allowed (hand-off metadata, not a ledger edit), while
  transaction create / edit / delete there stay `409 ACCOUNT_ARCHIVED`.
- **Reply** — `200` with every posted id (de-duplicated) and its resulting mark:

  ```json
  { "charges": [ { "id": 7, "sent_to_accountant_at": "2026-11-09T12:00:00.000Z" } ] }
  ```

  `mark-sent` is idempotent: an already-sent charge keeps (and reports) its original
  timestamp. `mark-unsent` reports `null` for every id; an already-unsent charge is a no-op.
