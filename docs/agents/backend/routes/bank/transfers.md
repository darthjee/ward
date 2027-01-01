# Routes — Bank → Transfers

[Routes — Bank](../bank.md) holds the base paths, shared rules and minimum role. Rules behind
these routes: [Bank — Transfers](../../../modules/bank/transfers.md).

## Create

`TransfersController` — `POST <base>/accounts/:accountId/transfers.json`. The path account is the
**source**; the body names the destination.

| Method | Route | Body | Success | Errors | Cache class |
|---|---|---|---|---|---|
| POST | `<base>/accounts/:accountId/transfers.json` | `CreateTransferDto` | `201 { "transfer": { id, source, destination } }` | `404`; `400 VALIDATION_FAILED` / `BAD_REQUEST`; `422 TRANSFER_SAME_ACCOUNT`, `ACCOUNT_NOT_FOUND`, `CURRENCY_MISMATCH`; `409 ACCOUNT_ARCHIVED`, `CONCURRENT_UPDATE` | `never` |

```json
{ "destination_account_id": 12, "amount": "150.00", "date": "2026-12-01",
  "description": "Savings top-up", "notes": "…" }
```

- `CreateTransferDto`, read through `@StrictBody()` (no other keys):
  `destination_account_id` (required integer, 1 to the `INT` column maximum), `amount` (required
  string, a **positive** magnitude parsed in the **source** account's currency exponent, at most
  10¹³ minor units; zero or negative → `400`), `date` (required `YYYY-MM-DD`, a real day, not after
  UTC today + 1), `description` (optional, trimmed, at most 255 code points; blank counts as
  absent), `notes` (optional, trimmed, at most 2000 code points).
- `description` given → used on both sides; absent → `Transfer to <destination name>` on the
  source and `Transfer from <source name>` on the destination.
- `source` is the `-X` transaction on the path account, `destination` the `+X` one on the
  destination; both are [transaction responses](transactions.md) (with `payment_generated:
  false`, `reconciliation: null`, [`bill: null`](transactions.md#the-bill-field) and their
  `transfer` field) sharing `date` and `notes`.
- Source of type `provider_expense` → `404`; a destination that is missing, of another owner,
  `provider_expense` or **archived** → one uniform `422 ACCOUNT_NOT_FOUND`; an archived source →
  `409 ACCOUNT_ARCHIVED`, checked after the destination. Full check order and the lock sequence:
  [Bank — Transfers](../../../modules/bank/transfers/operations.md#creating-a-transfer).
- Min role `user` (see [Minimum role](../bank.md#minimum-role)), `never` cached (`X-Skip-Cache`),
  invalidates the owner's prefix (class-level, from `@OwnerScopedController`). No new GET route;
  nothing for Navi.

## Edit and delete

There are no transfer `PATCH` / `DELETE` routes: a linked row goes through the
[transaction routes](transactions.md), on either side, and they are pair-aware (mirrored `amount`,
delete-both, the pair-lock errors). See [Pair-aware errors](transactions.md#pair-aware-errors).

## The `transfer` field

Every transaction response and every ledger row carries `transfer`:

```json
"transfer": null
"transfer": { "id": 9, "counterpart": { "transaction_id": 42, "account_id": 12,
              "account_name": "Savings", "account_type": "investment",
              "account_archived": false, "cleared": false }, "schedule_id": null }
```

- `null` for an unlinked row; the key is always present.
- `schedule_id` (integer or `null`) is the [transfer schedule](transfer-schedules.md) that
  generated the pair. The same batched query fills it; clients treat a missing value as `null`.
- `cleared` is true when the counterpart is in a finished reconciliation.
- The counterpart carries no account number, balance, currency or owner.
- It is filled by one batched query per response (none when no row is linked), never a query per
  row. Where it appears: the ledger, create / update responses of a transaction, both sides of the
  create and link responses.

> Folded from spec `docs/agents/specs/recurring-transfers/specs.md` by #428.

## Link / unlink

`TransferLinksController` — the transfer link is a **sub-resource of the transaction**, so link
and unlink never collide with the rule that a transfer is edited and deleted through the
transaction routes.

| Method | Route | Body | Success | Errors | Cache class |
|---|---|---|---|---|---|
| POST | `<base>/accounts/:accountId/transactions/:transactionId/transfer.json` | `LinkTransferDto` | `201 { "transfer": { id, source, destination } }` (same shape as the create above, `bill: null` on both sides) | `404`; `400`; `422 TRANSACTION_NOT_FOUND`, `TRANSFER_SAME_ACCOUNT`, `CURRENCY_MISMATCH`, `TRANSFER_AMOUNT_MISMATCH`; `409 ACCOUNT_ARCHIVED`, `TRANSACTION_NOT_LINKABLE`, `CONCURRENT_UPDATE` | `never` |
| DELETE | same path | — | `204`, empty body | `404`; `409 TRANSACTION_NOT_LINKABLE` (`payment_generated`), `TRANSACTION_NOT_LINKED`, `CONCURRENT_UPDATE` | `never` |

- `LinkTransferDto`: `counterpart_transaction_id` (required integer ≥ 1, at most the `INT`
  column maximum), read through `@StrictBody()` (no other keys).
- `:transactionId` is the path row; for unlink it may be either side.
- Both routes need `user` (see [Minimum role](../bank.md#minimum-role)), are `never` cached
  (`X-Skip-Cache`) and invalidate the owner's prefix (class-level, from
  `@OwnerScopedController`), which clears both ledgers and `accounts.json` at once. No new GET
  route; nothing for Navi.

## Error codes

| Status | Code | When |
|---|---|---|
| 400 | `TRANSFER_DIRECTION_FIXED` | `PATCH` of a linked row that flips the sign of `amount` (see [transactions](transactions.md#pair-aware-errors)) |
| 422 | `ACCOUNT_NOT_FOUND` | Create: destination missing, of another owner, `provider_expense` or archived (one generic body) |
| 409 | `TRANSFER_COUNTERPART_CLEARED` | A mirrored `PATCH` or a delete-both blocked by the **other** side being cleared |
| 422 | `TRANSACTION_NOT_FOUND` | Counterpart missing, of another owner, on a `provider_expense` account, or on an archived account (one generic body, modelled on `ACCOUNT_NOT_FOUND`) |
| 422 | `TRANSFER_SAME_ACCOUNT` | Create: destination is the path account. Link: counterpart on the path account, including the path row itself |
| 422 | `CURRENCY_MISMATCH` | Create / link: account currencies differ |
| 422 | `TRANSFER_AMOUNT_MISMATCH` | `a.amount ≠ −b.amount` |
| 409 | `ACCOUNT_ARCHIVED` | Create: source archived. Link: path account archived (unlink is allowed on archived accounts) |
| 409 | `TRANSACTION_NOT_LINKABLE` | A row is payment-generated or already linked; `error` also carries `reason` (`"already_linked"` \| `"payment_generated"`) and `side` (`"self"` \| `"counterpart"`) |
| 409 | `TRANSACTION_NOT_LINKED` | Unlink on a row with no transfer |
| 409 | `CONCURRENT_UPDATE` | Lock timeout / deadlock, or the pair changed under the locks |

`reason` and `side` are the only extra fields the exception filter copies into `error`, and only
under `TRANSACTION_NOT_LINKABLE` with an allowlisted value (`reason` ∈ {`already_linked`,
`payment_generated`}, `side` ∈ {`self`, `counterpart`}); anything else is dropped:

```json
{ "error": { "code": "TRANSACTION_NOT_LINKABLE",
             "message": "This transaction cannot be linked as a transfer.",
             "reason": "already_linked", "side": "counterpart" },
  "statusCode": 409, "timestamp": "…" }
```

Check order (404 → 400 → 422 → 409) and the lock order are in
[Bank — Transfers](../../../modules/bank/transfers.md). The body is validated before the
handler, so a malformed body on a path the caller doesn't own answers `400`, not `404`.
