# Transaction and ledger API

## Decision

Transaction responses and ledger rows gain one additive, nullable key, `bill`:

```json
{
  "bill": {
    "kind": "provider_bill",
    "id": 31,
    "description": "Internet",
    "due_date": "2026-11-08"
  }
}
```

| Field | Type | Rule |
|---|---|---|
| `kind` | `"provider_bill"` \| `"bill"` \| `"debt"` | See [model.md](model.md#source-resolution) |
| `id` | integer | ProviderBill id, or debt Account id |
| `description` | string | Live bill description or debt account name |
| `due_date` | `YYYY-MM-DD` | Nominal due date |

The key is **always present** on a transaction response and on a ledger row: an object or `null`.
The virtual `opening` row is not a transaction and has **no** `bill` key.

## Affected responses

There is no single-transaction GET route, and none is added. "Transaction detail" means the
transaction response returned by the writes.

| Route (under the owner's bank base path) | `bill` |
|---|---|
| GET `accounts/:accountId/transactions.json` (ledger rows) | object or `null` |
| POST `accounts/:accountId/transactions.json` | always `null` |
| PATCH `accounts/:accountId/transactions/:transactionId.json` | object or `null` |
| POST `accounts/:accountId/transfers.json` (both sides) | always `null` |
| POST `accounts/:accountId/transactions/:transactionId/transfer.json` (both sides) | always `null` (payment rows cannot be linked) |

Unchanged: DELETE and unlink (`204`), reconciliation routes, the accountant charges list, the
calendar, occurrences, `bills.json` and bill history.

The calendar and occurrence responses already have a `bill: { id, description }` key that means a
one-off bill only. It keeps that shape; the two keys are unrelated.

## Independence from other fields

- `payment_generated`, `transfer`, `reconciliation` and `sent_to_accountant_at` keep their values
  and rules.
- A non-null `bill` implies `payment_generated: true`. The reverse is false: a card statement
  payment row is `payment_generated: true` with `bill: null`.
- Request DTOs keep rejecting `bill` as an unknown field (`400`).

## Client presentation

- The ledger (and any view built on its rows) shows a small read-only marker under the
  description, for example `Bill: Internet · 2026-11-08`, with the date formatted in the display
  locale.
- Links keep the owner context:

| `kind` | Route |
|---|---|
| `provider_bill` | `/bank/bills/:id/history` |
| `bill` | `/bank/bills/:id/history` (`/bank/bills/:id/edit` as an optional secondary action, where the role allows) |
| `debt` | `/bank/debts/:id` |

- `null`, a missing key or an unknown `kind` renders no marker.
- The description is rendered as text, never as HTML.
- A target that answers 404 follows the existing not-found behaviour. No other route is guessed.
- The marker adds no control and does not replace any existing indicator.

## Reference

- [Routes: Bank transactions](https://github.com/darthjee/ward/blob/main/docs/agents/backend/routes/bank/transactions.md)
- [`transaction-response.ts`](https://github.com/darthjee/ward/blob/main/backend/src/bank/transactions/transaction-response.ts)
- [`routes.js`](https://github.com/darthjee/ward/blob/main/frontend/assets/js/utils/routing/routes.js)

## Required tests

- The exact key set on every route of the table, and no `bill` key on `opening`.
- Client: each kind, `null`, missing key, unknown kind, escaped text, personal and organization
  links.
