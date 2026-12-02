# Link picker modal

`LinkTransferModal.jsx` — two-step picker opened from a ledger row:

1. **Account** — list from step 02; empty state when no eligible account.
2. **Row** — that account's ledger via `BankClient.listTransactions(context, accountId, page)` with
   `BankPagination`; each row shows date/description/amount; ineligible rows are disabled with their
   reason (`linkDisabledReason`). Back button returns to step 1.

Choosing an enabled row calls `linkTransfer`; pending state disables the list; on success close and
reload the account detail; on error show `classifyTransferError`'s message (session expired → nothing;
409/422 → message and reload the row page).

Split into `TransferLinkController.js` (state machine: step, selected account, page, pending, error),
`hooks/useLinkTransferPicker.js`, and `helpers/LinkTransferModalHelper.jsx` (render of each step) to
respect file-size limits.

## Files to Change
- `frontend/assets/js/components/resources/bank/common/transfers/LinkTransferModal.jsx` — new
- `frontend/assets/js/components/resources/bank/common/transfers/helpers/LinkTransferModalHelper.jsx` — new
- `frontend/assets/js/components/resources/bank/common/transfers/controllers/TransferLinkController.js` — new
- `frontend/assets/js/components/resources/bank/common/transfers/hooks/useLinkTransferPicker.js` — new
- matching specs (account filtering, disabled rows with reasons, pagination, submit, errors)
