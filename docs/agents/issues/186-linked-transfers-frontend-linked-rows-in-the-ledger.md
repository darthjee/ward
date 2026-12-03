## Description

*Linked transfers* epic (#86), #186: show linked transfer rows in the ledger and make editing / deleting them reflect the pair behaviour. On the shared `bank/common` account detail. Consumes the `transfer` field from #183 and the pair-aware routes from #184.

Every ledger row carries `transfer: null | { id, counterpart: { transaction_id, account_id, account_name, account_type, account_archived, cleared } }`.

**Depends on** #183 (the `transfer` field, including `account_type`) and #184 (pair-aware edit / delete); both are still open, so this issue is implemented after them.

## Solution

- **Marker** — "⇄ `<counterpart name>`" on linked rows, linking to the counterpart account's detail page (the page of its type), with "(archived)" when `account_archived`.
- **Editing a linked row**:
  - the **In / Out toggle is read-only** (direction is fixed; a sign flip is a 400);
  - the amount carries a hint "also updates `<counterpart>`" (the amount is mirrored server-side);
  - date, description and notes edit only this side;
  - **pair locks** — amount is read-only and **Delete is hidden** when **either** side is cleared (`reconciliation` on the row, `transfer.counterpart.cleared` for the other side), on top of the existing cleared-row locks. The server 409 stays the backstop.
- **Delete confirmation** — "This deletes both sides of the transfer (`<this account>` and `<counterpart>`)."
- **Errors** — 409 `TRANSFER_COUNTERPART_CLEARED` → "The other side, in `<counterpart>`, is cleared — undo its statement first."; `ACCOUNT_ARCHIVED` for an archived counterpart.
- **Role gating** via `useCan`: Edit → `ACTIONS.WRITE`, Delete → `ACTIONS.DELETE` (unchanged; linked rows are not payment-generated).
- Treat a missing `transfer` as `null` (cached pre-deploy responses).
- Reconcile mode: unchanged — each side ticks independently; the marker just shows.

## Design decisions

### Counterpart link target

- The link needs the counterpart's account **type** to choose the section base. **Decided:** `account_type` is part of #183's `transfer.counterpart` payload (already in #183's spec), and it is mapped with the **existing** `SECTION_BY_TYPE` map in `common/sections.js` (`SECTION_BY_TYPE.get(type)`, as `CalendarEntry` and `accountTypeGuard` already do) — no new helper. The href is `ledgerPageHref(context, base, account_id, 1)` (same owner context as the page).
- An unknown or missing type (`SECTION_BY_TYPE.get` returns `undefined`) renders the marker as plain text, with no link.

### Code placement

- Extend the **existing** `common/transfers/` folder (created by #185, which already holds `TransferForm`, `canTransfer` and `controllers/`):
  - `controllers/transferRow.js`: `transferOf(row)` (returns `row.transfer ?? null`, so a missing field behaves like `null`), `isLinked(row)`, `isPairLocked(row)` (`isCleared(row) || transfer.counterpart.cleared || transfer.counterpart.account_archived`).
  - `TransferMarker.jsx`: the ⇄ marker, rendered after `ClearedMarker` and before `UnreconciledWarningBadge` in `LedgerTableHelper.renderRow`. It renders a `badge text-bg-light` with "⇄ <counterpart name>" as a link, plus a muted "(archived)" suffix.
  - `controllers/transferErrors.js`: the error message map (see Errors).
- `eligibility.js` stays reconciliation-only.

### Form locks (`LedgerFormHelper`)

- The existing `locked` flag (this row cleared → date + amount + toggle read-only, `CLEARED_HINT`) is unchanged.
- On a linked row:
  - the **In / Out toggle** is always disabled;
  - when `isPairLocked`, the **amount** is read-only, with the hint "Locked — the other side, in <counterpart>, is cleared." (or "…is archived."). The date stays editable unless this row itself is cleared, because a date only touches this side;
  - otherwise, the amount hint is "Also updates <counterpart>."
- A counterpart that is **archived** also locks amount and Delete, because the server would answer 409 `ACCOUNT_ARCHIVED`.

### Delete confirmation

- Keep the single `transaction` confirmation kind; `transactionBody` branches on `isLinked`: "Delete the transfer “<description>”? This deletes both sides of the transfer (<this account> and <counterpart>). This cannot be undone." The page's account name is already in state, but `transactionBody` only receives the transaction today, so the account name is threaded through the confirmation (e.g. `confirmation.accountName`).
- The existing "sent to accountant" warning (`SENT_WARNING`) is still appended when `sent_to_accountant_at` is set, as for unlinked rows.
- `renderDelete` hides Delete when `isPairLocked(row)`, on top of `isCleared`.

### Errors

- `TRANSFER_COUNTERPART_CLEARED` → "The other side, in <counterpart>, is cleared — undo its statement first."
- `ACCOUNT_ARCHIVED` on a linked row → "The other side, in <counterpart>, is archived."
- `400` sign flip → "A transfer's direction cannot be changed." This is a fallback only; the toggle prevents it.
- Placement: form-level alert for edits, page alert for delete (as today). On these 409s the ledger is **reloaded**, so the stale `cleared` / archived state updates and the locks apply.

### After save

- Only the current account and its ledger reload, as today. The amount hint before saving is enough; there is no extra toast. The counterpart's cache is invalidated by the backend (owner prefix).

### Reconcile mode and archived accounts

- The marker shows in reconcile mode and on archived (read-only) accounts, and the link stays active. Ticking is unchanged and independent per side.

## Edge cases

- Counterpart archived after the page loaded → the server 409 triggers a reload, and then the locks show.
- Counterpart cleared after the page loaded → the same.
- Counterpart deleted (the whole pair is deleted from the other side) → editing or deleting this row gets a 404 → existing not-found handling plus a ledger reload.
- A cached pre-deploy response without `transfer` → treated as `null` (unlinked).

## Non-functional

- **Scope / module**: frontend only, inside `bank/common`; no new routes, so caching, memory and performance are not affected.
- **Data**: the counterpart belongs to the same owner, and no account number is shown, as #183 already excludes it.
- **Backward compatibility**: unlinked rows are unchanged; a missing `transfer` is handled.

## Testing (Jasmine)

- Marker and link, "(archived)".
- Read-only In / Out toggle, amount hint, locks when the row or the counterpart is cleared.
- Delete-both confirmation text; `TRANSFER_COUNTERPART_CLEARED` message.
- Unlinked rows unchanged (regression); missing `transfer` handled as `null`.
- `transferRow.js` unit specs (`isPairLocked` for each cause); marker link per counterpart type and unknown / missing type → no link.
- Locks on an archived counterpart; date editable on a pair-locked (counterpart-cleared) row.
- 409 / 404 on a linked row reload the ledger.

## Out of scope

Creating transfers (#185), backend (#182–#184), docs (#187), unlink (#181).
