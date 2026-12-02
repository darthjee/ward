# Link eligibility, account list and error messages

Pure, testable helpers under `components/resources/bank/common/transfers/`:

- `controllers/linkCandidates.js`:
  - `filterLinkAccounts(accounts, currentAccount)` — same currency, not the current account, not
    `provider_expense`, not archived.
  - `linkDisabledReason(row, sourceRow)` — `'amount'` when `row.amount` ≠ −`sourceRow.amount`
    (compare as decimal strings/minor units, not floats), `'linked'` when `row.transfer` is set,
    `'billPayment'` when `row.payment_generated`; `null` when eligible. Readable labels: "amount
    doesn't match", "already linked", "bill payment".
  - `canLinkRow(row)` / `canUnlinkRow(row)` for the ledger action visibility.
- Account list: reuse #185's destination-account loader (per-type `listAccounts` for regular, debt,
  investment) and apply `filterLinkAccounts`. Only if #185 didn't provide a shared loader, create
  `hooks/useTransferAccounts.js` with `buildTransferAccountsLoadEffect` so #185 / later code can adopt it.
- `controllers/transferErrors.js` (modelled on `reconciliationErrors.js`): `TRANSFER_MESSAGES` Map and
  `classifyTransferError`, with `TRANSACTION_NOT_LINKABLE` messages varying by `reason` × `side`.

## Files to Change
- `frontend/assets/js/components/resources/bank/common/transfers/controllers/linkCandidates.js` — new
- `frontend/assets/js/components/resources/bank/common/transfers/controllers/transferErrors.js` — new
- `frontend/assets/js/components/resources/bank/common/transfers/hooks/useTransferAccounts.js` — only if #185 has no shared loader
- matching specs under `frontend/specs/assets/js/components/resources/bank/common/transfers/`
