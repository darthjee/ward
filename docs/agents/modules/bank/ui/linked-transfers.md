# Bank — UI: Linked transfers

Part of [Bank — UI](../ui.md). Linking, unlinking, creating and editing linked transfers on the account detail page.

## Linked transfers: link / unlink

[#181](https://github.com/darthjee/ward/issues/181) — on the shared `bank/common` account
detail ledger (rules: [Bank — Transfers](../transfers.md)).

- **Link as transfer** — on an unlinked, non-payment-generated row of an active account (never
  on a credit card ledger), opens
  a two-step picker (`transfers/LinkTransferModal.jsx`):
  1. **Account** — the owner's active accounts of the same currency, excluding this account and
     `provider_expense` (the same list as the new-transfer destination select, shared through
     `eligibleDestinations` / `useTransferDestinations`).
  2. **Row** — that account's paginated ledger. Rows that can't be linked are shown disabled
     with a reason computed client-side (`transfers/controllers/linkCandidates.js`): "bill
     payment", "already linked", "amount doesn't match" (amount ≠ −X, compared as decimal
     strings). Choosing an enabled row calls the link POST, then closes and reloads.
- **Unlink transfer** — on a linked, non-payment-generated row (also on an archived account),
  with a confirmation: "Both rows stay as independent transactions in `<this>` and
  `<counterpart>`."
- **Errors** — `TRANSACTION_NOT_LINKABLE` (per `reason` / `side`), `TRANSFER_AMOUNT_MISMATCH`,
  `TRANSACTION_NOT_FOUND` and `TRANSACTION_NOT_LINKED` map to readable messages
  (`transfers/controllers/transferErrors.js`, `linkErrorFor`); on a 409 / 422 the picker reloads
  the row page (a race lost between listing and linking is the realistic case).
- **Role gating** — both actions need `ACTIONS.WRITE` via `useCan`; readers see neither. The
  server stays the enforcement.

## Linked transfers: create and linked rows

[#185](https://github.com/darthjee/ward/issues/185) and
[#186](https://github.com/darthjee/ward/issues/186) — on the shared `bank/common` account detail
page, so every account type except credit cards and providers gets them (rules: [Bank — Transfers](../transfers.md)).

- **Transfer button** — rendered by `transfers/TransferForm.jsx` in the detail page (not in the
  per-type shortcut slots), after the shortcuts and before the ledger form. It shows only when
  `canTransfer(account, { canWrite })`: `ACTIONS.WRITE` via `useCan`, an active account, and neither
  `provider_expense` nor `credit_card`. Clicking it toggles an inline form and loads the destinations (one
  `accounts.json` call per type: regular, debt, investment, active only).
- **Form** — **Destination** select (`Choose an account`, grouped as Accounts / Debts /
  Investments, sorted by name; only the same currency, active, not this account, not
  `provider_expense`), **Amount (`<currency>`)** (positive), **Date** (defaults to today, not in
  the future), optional **Description** (placeholder `Transfer to <destination> / Transfer from
  <source>`) and optional **Notes**. Choosing a debt shows "A transfer does not pay a scheduled
  occurrence — use Pay for that."; no eligible account shows "No other active account in
  `<currency>`." and disables Submit. On success the form closes and the account and ledger
  reload.
- **Errors** — `TRANSFER_SAME_ACCOUNT` ("Choose a different account"), `ACCOUNT_NOT_FOUND`
  ("Account not available", also clears the choice and reloads the list) and `CURRENCY_MISMATCH`
  appear under the destination; `ACCOUNT_ARCHIVED` ("This account is archived") and any other
  failure appear in the form alert.
- **Marker** — `transfers/TransferMarker.jsx` shows `⇄ <counterpart name>` on a linked row,
  linking to the counterpart account's detail page, with " (archived)" when the counterpart
  account is archived.
- **Editing a linked row** — the **In / Out** toggle is read-only (the direction is fixed).
  The amount shows "Also updates `<counterpart>`." or, when locked, "Locked — the other side, in
  `<counterpart>`, is cleared." (or archived). The amount is read-only when either side is
  cleared or the counterpart's account is archived; `date`, `description` and `notes` stay
  independent.
- **Delete** — hidden when the row or its counterpart is cleared (or the counterpart's account is
  archived); on a bill-payment pair it is replaced by "Undo the payment from the bill". The
  confirmation of a linked row reads "This deletes both sides of the transfer (`<this>` and
  `<counterpart>`)."
- **Pair errors** (`transfers/controllers/transferErrors.js`, `transferErrorFor`) —
  `TRANSFER_COUNTERPART_CLEARED` ("The other side, in `<counterpart>`, is cleared — undo its
  statement first."), `ACCOUNT_ARCHIVED` ("The other side, in `<counterpart>`, is archived."),
  `BILL_PAYMENT_TRANSACTION` and the sign flip (`TRANSFER_DIRECTION_FIXED`: "A transfer's
  direction cannot be changed.").
- **Role gating** — Transfer and Edit need `ACTIONS.WRITE`, Delete needs `ACTIONS.DELETE`, via
  `useCan`. The frontend treats a missing `transfer` as unlinked.
