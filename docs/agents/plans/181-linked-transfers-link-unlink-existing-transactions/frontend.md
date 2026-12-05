# Frontend Plan: Linked transfers: link / unlink existing transactions

Main plan: [plan.md](plan.md)

## Shared contracts

Consumes:
- `POST <base>/accounts/:accountId/transactions/:transactionId/transfer.json`, body
  `{ counterpart_transaction_id }` → `201 { transfer: { id, source, destination } }`.
- `DELETE` same path → `204`.
- Errors in `{ error: { code, message, details?, reason?, side? } }`; `TRANSACTION_NOT_LINKABLE`
  carries `reason` (`already_linked` | `payment_generated`) and `side` (`self` | `counterpart`).
  Other codes: `TRANSACTION_NOT_FOUND`, `TRANSFER_SAME_ACCOUNT`, `CURRENCY_MISMATCH`,
  `TRANSFER_AMOUNT_MISMATCH`, `TRANSACTION_NOT_LINKED`, `ACCOUNT_ARCHIVED`, `CONCURRENT_UPDATE`.
- Ledger rows: `id`, `amount` (signed decimal string), `payment_generated`, #183's `transfer`.
- Both actions need `ACTIONS.WRITE` (role `user`).

Relies on #185 (transfer client, destination account list) and #186 (linked-row marker) being merged.

## Steps

- [01 — Client calls and ApiError extras](frontend/01-client.md)
- [02 — Link eligibility, account list and error messages](frontend/02-eligibility-and-errors.md)
- [03 — Link picker modal](frontend/03-link-picker.md)
- [04 — Ledger actions and unlink confirmation](frontend/04-ledger-actions.md)

## CI Checks

- `frontend`: `docker-compose run --rm ward_fe yarn coverage` (CI job: `jasmine`)
- `frontend`: `docker-compose run --rm ward_fe yarn lint` (CI job: `frontend-checks`)

## Notes

- #185/#186 are merged: extend their files (`TransfersClient.js`, `transferErrors.js`,
  `useTransferDestinations.js` / `transferDestinations.js`, `transferRow.js`) rather than duplicating them.
- `AccountDetailHelper.jsx` is at 288 / 300 lines: the picker lives in its own component tree
  under `common/transfers/`, and the unlink confirmation kind may need extracting (e.g. into a
  `transfers/` helper) to stay under the limit.
- Archived accounts: today `state.readOnly` hides every row action. Show **Unlink** on archived accounts
  (backend allows it, and hiding it would leave the user stuck); keep **Link** hidden there.
- The client-side eligibility check is a convenience; always handle server errors (realistic case: a
  race lost between listing and linking → reload the picker's ledger page).
