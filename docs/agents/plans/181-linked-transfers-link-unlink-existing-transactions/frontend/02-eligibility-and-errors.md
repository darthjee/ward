# Link eligibility, account list and error messages

Pure, testable helpers under `components/resources/bank/common/transfers/`:

- `controllers/linkCandidates.js`:
  - `filterLinkAccounts(accounts, currentAccount)` — same currency, not the current account, not
    `provider_expense`, not archived.
  - `linkDisabledReason(row, sourceRow)` — checked in this order: `'billPayment'` when
    `row.payment_generated` (bill pairs from #180 also carry `transfer`), `'linked'` when
    `row.transfer` is set, `'amount'` when `row.amount` ≠ −`sourceRow.amount` (compare as decimal
    strings/minor units, not floats); `null` when eligible. Readable labels: "bill payment",
    "already linked", "amount doesn't match".
  - `canLinkRow(row)` / `canUnlinkRow(row)` for the ledger action visibility.
- Account list: reuse #185's `hooks/useTransferDestinations.js` / `controllers/transferDestinations.js`
  (`eligibleDestinations`) — share its filtering with `filterLinkAccounts` rather than adding a new loader.
- Extend the existing `controllers/transferErrors.js` (`TRANSFER_MESSAGES`): add the link/unlink codes,
  with `TRANSACTION_NOT_LINKABLE` messages varying by `reason` × `side`; keep the existing entries.

## Files to Change
- `frontend/assets/js/components/resources/bank/common/transfers/controllers/linkCandidates.js` — new
- `frontend/assets/js/components/resources/bank/common/transfers/controllers/transferErrors.js` — extend
- `frontend/assets/js/components/resources/bank/common/transfers/controllers/transferDestinations.js` — share filtering if needed
- matching specs under `frontend/specs/assets/js/components/resources/bank/common/transfers/`
