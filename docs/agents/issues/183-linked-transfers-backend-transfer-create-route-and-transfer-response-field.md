## Description

*Linked transfers* epic (#86), #183: the route that creates a transfer between two accounts of the **same owner** as one linked pair, and the `transfer` field that tells every ledger row whether it is linked and to what. Builds on the `bank_transfers` table and `bank_transactions.transfer_id` from #182.

## Solution

### Route

`POST <base>/accounts/:accountId/transfers.json` (`<base>` = `/bank` or `/orgs/:orgId/bank`) — the path account is the **source**.

```json
{ "destination_account_id": 12, "amount": "150.00", "date": "2026-12-01",
  "description": "Savings top-up", "notes": "…" }
```

- `amount` — a **positive magnitude**; the server writes **−X on the source, +X on the destination**. Amount ≤ 0, or a date after UTC today + 1 → 400.
- `description` — optional: given → used on both sides; absent → "Transfer to `<destination>`" / "Transfer from `<source>`" (truncated within 255 like payment descriptions). `notes` optional, on both sides.
- Writes the `bank_transfers` row and both transactions in **one DB transaction**; any failure saves nothing.
- Response `201 { transfer: { id, source: <transaction>, destination: <transaction> } }`.
- **Min role** `user` (organizations); Personal is owner-only.
- **Cache** — `@CachePolicy(CacheClass.Never)` (`X-Skip-Cache`); the controller is an `@OwnerScopedController('bank')`, so `InvalidatesOwner()` clears the whole owner prefix on 2xx — both accounts' ledgers and balances at once, since both share the owner. No new GET; nothing for Navi.
- New thin resident `TransfersController`; logic in the lazy `BankModule` (`TransferService` + writer).

### Rules and errors (check order 404 → 400 → 422 → 409)

| Case | Response |
|---|---|
| Source path account missing / not visible / `provider_expense` | 404 (uniform) |
| Destination = source | 422 `TRANSFER_SAME_ACCOUNT` |
| Destination missing, of another owner, `provider_expense`, or archived | 422 `ACCOUNT_NOT_FOUND` (existing body-reference code; never reveals another owner's account; archived folds in exactly like an archived paying account in `PayingAccountResolver`) |
| Currency mismatch | 422 `CURRENCY_MISMATCH` (existing code; no conversion) |
| Source archived | 409 `ACCOUNT_ARCHIVED` |

- "Same owner" means exactly the same owner: Personal→Personal or org A→org A. Allowed types on either side: `regular`, `debt`, `investment` (never `provider_expense`).
- The destination resolver follows `paying-account.resolver.ts`: one `findOne` with owner where + id + allowed types + `archivedAt IS NULL`, `pessimistic_read`-locked when given the transactional manager.
- `400` covers the DTO (`@StrictBody()`, `@IsLedgerDate()`, unknown keys) and the amount checked against the **source** account's currency (positive, its exponent, at most 10^13 minor units — the same rules as the transaction create, minus the sign); it runs after the source 404 since it needs the source's currency.

### `transfer` field on transactions

Ledger rows and transaction responses (create / update) gain:

`transfer: null | { id, counterpart: { transaction_id, account_id, account_name, account_type, account_archived, cleared } }`

- `cleared` = the counterpart is in a finished reconciliation statement.
- `account_type` = the counterpart account's type (`regular` / `debt` / `investment`), so the frontend (#186) can link to its detail page.
- **No account number**, balance or currency for the counterpart.
- Present (as `null` when unlinked) on **every** ledger row and transaction response, `provider_expense` ledgers included — no conditional absence like the hand-off mark. The plain transaction create always answers `transfer: null` (no query). The transaction PATCH response resolves its row's counterpart through the same batched lookup (a batch of one).
- **Orphan leg** — a `transfer_id` whose other row no longer exists (e.g. one side deleted through the plain DELETE before #184) answers `transfer: null`: there is no pair to show or lock.
- Linked rows stay `payment_generated: false`.
- **Performance** — one **batched** query per ledger page for its distinct `transfer_id`s (`bank_transactions` by `transfer_id`, joined to `bank_accounts` and `bank_reconciliations`), **not** a join inside the ledger query (the running-balance window function runs over the whole ledger before the `LIMIT`). Running balance and balances unchanged.

### Edge cases and concurrency

- `description` / `notes` are trimmed (`trimString`); a blank or whitespace-only `description` is treated as absent (default "Transfer to/from …" texts), matching the frontend client, which omits blanks. A blank `notes` is stored as `null`. Over 255 / notes max code points → 400.
- Default descriptions: fixed prefix + the other account's name, the name cut by code points so the whole text fits 255 (as `paymentDescription` does).
- **Locks** — inside the DB transaction both accounts are share-locked (`pessimistic_read`) in **ascending account id order** (so A→B and B→A never invert), and the archived rules (source 409, destination 422) are re-checked under those locks. The whole write runs inside `mapDeadlock` → 409 `CONCURRENT_UPDATE` on a deadlock.

### Frontend contract (already merged in #185 / #186)

The request body (`destination_account_id`, `amount`, `date`, `description`, `notes`), the `201 { transfer: { id, source, destination } }` envelope, the error codes `TRANSFER_SAME_ACCOUNT`, `ACCOUNT_NOT_FOUND`, `CURRENCY_MISMATCH`, `ACCOUNT_ARCHIVED`, and the `transfer.counterpart` fields above are exactly what `TransfersClient`, `TransferFormController` and `transferRow.js` already consume — no frontend change is expected. Only `TRANSFER_SAME_ACCOUNT` is a new code in `core/error-codes.ts`.

### Backward compatibility

- Additive only: existing rows all have `transfer_id = NULL` (#182 had no backfill) and answer `transfer: null`. The frontend already treats a missing `transfer` (cached pre-deploy response) as `null`.
- The existing spec `transaction-response.spec.ts` ("never leaks the transfer link") is **replaced**: it now asserts `transfer: null` for unlinked rows and still asserts no raw `transfer_id` / `transferId`.

### Rollout

#183 and #184 ship in the **same release**: without #184's pair-aware PATCH / DELETE, editing or deleting one side through the plain transaction routes would let the pair drift or orphan a leg. No interim guard is added in #183.

## Testing

- Unit: writer (both rows + transfer, signs, descriptions incl. blank → default and long-name truncation, all-or-nothing, ascending-id lock order, deadlock → `CONCURRENT_UPDATE`), destination resolver (each 422), response specs for `transfer` (null vs. counterpart, `cleared`, `account_archived`, no account number, orphan leg → `null`, plain create → `null`, PATCH response of a linked row carries its counterpart), DTO (positive magnitude, strict body).
- e2e `transfers.e2e-spec.ts` with `owner-matrix.ts`: Personal and organization, cross-owner destination → 422, non-member → 404, `user` may create; ledger of both accounts shows the linked rows; cache headers (`X-Skip-Cache`, owner-prefix `X-Cache-Invalidate` on 2xx, none on 4xx).
- e2e: archived destination → 422 `ACCOUNT_NOT_FOUND`; archived source → 409 `ACCOUNT_ARCHIVED`; currency mismatch → 422; amount over the source currency's exponent → 400.
- Cache agent: read-only check of the new route's `@CachePolicy(Never)`.

## Out of scope

Pair-aware edit / delete of linked rows (#184), frontend (#185, #186), docs (#187), bill payments (#180), linking / unlinking existing transactions (#181).
