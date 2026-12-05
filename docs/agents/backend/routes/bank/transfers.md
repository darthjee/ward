# Routes — Bank → Transfers

[Routes — Bank](../bank.md) holds the base paths, shared rules and minimum role. Rules behind
these routes: [Bank — Transfers](../../../modules/bank/transfers.md).

## Link / unlink

`TransferLinksController` — the transfer link is a **sub-resource of the transaction**, so link
and unlink never collide with #86's rule that a transfer is edited and deleted through the
transaction routes.

| Method | Route | Body | Success | Errors | Cache class |
|---|---|---|---|---|---|
| POST | `<base>/accounts/:accountId/transactions/:transactionId/transfer.json` | `LinkTransferDto` | `201 { "transfer": { id, source, destination } }` (same shape as `transfers.json` create) | `404`; `400`; `422 TRANSACTION_NOT_FOUND`, `TRANSFER_SAME_ACCOUNT`, `CURRENCY_MISMATCH`, `TRANSFER_AMOUNT_MISMATCH`; `409 ACCOUNT_ARCHIVED`, `TRANSACTION_NOT_LINKABLE`, `CONCURRENT_UPDATE` | `never` |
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
| 422 | `TRANSACTION_NOT_FOUND` | Counterpart missing, of another owner, on a `provider_expense` account, or on an archived account (one generic body, modelled on `ACCOUNT_NOT_FOUND`) |
| 422 | `TRANSFER_SAME_ACCOUNT` | Counterpart on the path account, including the path row itself |
| 422 | `CURRENCY_MISMATCH` | Account currencies differ |
| 422 | `TRANSFER_AMOUNT_MISMATCH` | `a.amount ≠ −b.amount` |
| 409 | `ACCOUNT_ARCHIVED` | Path account archived (link only — unlink is allowed on archived accounts) |
| 409 | `TRANSACTION_NOT_LINKABLE` | A row is payment-generated or already linked; `error` also carries `reason` (`"already_linked"` \| `"payment_generated"`) and `side` (`"self"` \| `"counterpart"`) |
| 409 | `TRANSACTION_NOT_LINKED` | Unlink on a row with no transfer |
| 409 | `CONCURRENT_UPDATE` | Lock timeout / deadlock, or the pair changed under the unlink's locks |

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
