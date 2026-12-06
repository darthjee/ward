# Routes reference

Document the create route and the pair-aware behaviour of the transaction routes, in the split
layout from #205.

- `backend/routes/bank/transfers.md`:
  - a *Create* section before *Link / unlink*: `TransfersController`,
    `POST <base>/accounts/:accountId/transfers.json` (path account = source), the body DTO
    (`destination_account_id`, `amount`, `date`, `description`, `notes` with their real bounds),
    `201 { "transfer": { id, source, destination } }`, every error, min role `user`, cache class
    `never`, owner-prefix invalidation;
  - a *The `transfer` field* section: `null | { id, counterpart: { transaction_id, account_id,
    account_name, account_archived, cleared } }` (as shipped), where it appears;
  - add the create-route codes (`ACCOUNT_NOT_FOUND`, archived destination, sign-flip code,
    `TRANSFER_COUNTERPART_CLEARED`) to the *Error codes* table or a second table.
- `backend/routes/bank/transactions.md`: add `transfer` to the transaction response and the
  ledger example; PATCH errors gain the sign-flip code (if 400 / 409 / 422 as shipped),
  `TRANSFER_COUNTERPART_CLEARED`, `CONCURRENT_UPDATE` if shipped; DELETE errors gain
  `TRANSFER_COUNTERPART_CLEARED`; a short bullet that linked rows are pair-aware, linking to the
  transfers concern page.
- `backend/routes/bank.md`: a *Minimum role* row `POST | accounts/:accountId/transfers.json |
  user`; the *Parts* entry becomes "`TransfersController` (create) and
  `TransferLinksController` (link / unlink)". Controller list is already correct.
- `backend/routes.md`: add `[Transfers](routes/bank/transfers.md)` to the bank sub-list, after
  Transactions.

## Files to Change

- `docs/agents/backend/routes/bank/transfers.md` — create route, `transfer` field, error codes.
- `docs/agents/backend/routes/bank/transactions.md` — `transfer` field, pair-aware errors.
- `docs/agents/backend/routes/bank.md` — min-role row, Parts entry.
- `docs/agents/backend/routes.md` — Transfers sub-list entry.
