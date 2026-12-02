# Ledger actions and unlink confirmation

- `useAccountDetail.js`: add `canWrite = useCan(ACTIONS.WRITE)` and the picker open/close state
  (transaction being linked).
- `LedgerTableHelper.jsx`: `renderLink` (shown when `canWrite`, not `readOnly`, `canLinkRow(row)`)
  and `renderUnlink` (shown when `canWrite` and `row.transfer` set and not `payment_generated`,
  **including on archived/readOnly accounts** — adjust `renderActions` so the actions cell renders
  for this case). Consider a dedicated spec file (`LedgerTableHelperTransferSpec.js`) like the
  reconciliation one.
- `detailHandlers.js`: `onLinkTransfer(t)` opens the picker; `onUnlinkTransfer(t)` sets confirmation
  `{ kind: 'unlinkTransfer', transaction: t }`; add the `CONFIRM_ACTIONS` entry.
- `BankAccountDetailController.js`: `unlinkTransfer(transaction)` via `run(...)`, errors through
  `classifyTransferError`.
- `AccountDetailHelper.jsx`: `unlinkTransfer` entry in `CONFIRM_KINDS` — title "Unlink transfer",
  body "Both rows stay as independent transactions in `<this>` and `<counterpart>`." (counterpart
  account name from #183's `transfer` field), confirm label "Unlink"; `confirmPending` covers the
  unlink action; render `LinkTransferModal`.
- Specs: role gating (`viewer` sees neither action), visibility rules, confirmation copy, handler wiring.

## Files to Change
- `frontend/assets/js/components/resources/bank/common/detail/hooks/useAccountDetail.js`
- `frontend/assets/js/components/resources/bank/common/detail/helpers/LedgerTableHelper.jsx`
- `frontend/assets/js/components/resources/bank/common/detail/helpers/AccountDetailHelper.jsx`
- `frontend/assets/js/components/resources/bank/common/detail/controllers/detailHandlers.js`
- `frontend/assets/js/components/resources/bank/common/detail/controllers/BankAccountDetailController.js`
- matching specs under `frontend/specs/assets/js/components/resources/bank/common/detail/`
