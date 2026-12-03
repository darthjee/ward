# Plan: Linked transfers — frontend linked rows in the ledger

Issue: [186-linked-transfers-frontend-linked-rows-in-the-ledger.md](../../issues/186-linked-transfers-frontend-linked-rows-in-the-ledger.md)

## Overview
This plan renders linked transfer rows on the shared `bank/common` account detail page. It covers:
- the ⇄ marker and its link;
- form locks and hints;
- pair-aware Delete visibility and confirmation text;
- transfer-specific error messages.

It consumes the `transfer` field from #183 and the pair-aware edit/delete routes from #184.

## Context
Every ledger row has `transfer: null | { id, counterpart: { transaction_id, account_id, account_name, account_type, account_archived, cleared } }`. A missing `transfer` (from a cached pre-deploy response) is treated as `null`.

All paths are relative to `frontend/`:
- `C` = `assets/js/components/resources/bank/common`
- `S` = `specs/assets/js/components/resources/bank/common`

Existing pieces this plan builds on:
- `C/transfers/` was created by #185.
- `C/sections.js` provides `SECTION_BY_TYPE`.
- `C/detail/ledgerPageHref.js` provides `ledgerPageHref(context, base, accountId, page)`.
- `isCleared` is in `C/reconciliation/controllers/eligibility.js`.
- `reconciliationErrors.js` is the pattern for mapping error codes to messages.

## Steps

- [01 — Transfer row controllers and error messages](frontend/01-transfer-row-controllers.md)
- [02 — TransferMarker and ledger table wiring](frontend/02-transfer-marker-and-table.md)
- [03 — Ledger form locks and hints](frontend/03-ledger-form-locks.md)
- [04 — Delete-both confirmation](frontend/04-delete-confirmation.md)
- [05 — Transfer error handling on edit and delete](frontend/05-error-handling.md)

## CI Checks
- `frontend`: `docker-compose run --rm ward_fe yarn test` (CI job: `jasmine`, which runs `yarn coverage`)
- `frontend`: `docker-compose run --rm ward_fe yarn lint` (CI job: `frontend-checks`)

## Notes
- **Error placement differs from the spec's "as today".** Today, `LedgerFormController.handleError` sends only 400 `validation` errors to the form-level alert. 409, 404 and 403 go to the page alert and trigger `reload()`. This plan keeps that behaviour: transfer 409s use the page alert plus reload, with the transfer-specific message swapped in. The reload is what the spec relies on, so the stale locks get applied. The 400 sign-flip fallback stays form-level, because it is a `validation` error.
- **404 shows no message.** `BankErrorAlert` renders nothing for `notFound`. A 404 on a linked row therefore just reloads the ledger, which matches "existing not-found handling plus a ledger reload".
- **Owner context.** `LedgerTableHelper` state has no `context` today. It must be threaded from `AccountDetailHelper.renderLoaded` (`state.context`) so that `TransferMarker` can build `ledgerPageHref`.
- **File size.** `AccountDetailHelper.jsx` is 269 lines and the limit is 300. Keep the additions small; extract the confirmation bodies into a helper module if needed.
- **Unchanged areas.**
  - `eligibility.js` stays reconciliation-only.
  - Reconcile-mode ticking is unchanged.
  - Edit gating stays as it is (read-only/archived and payment-generated). Linked rows are not payment-generated.
- **Locked values in the payload.** `validateLedgerValues` always sends a signed `amount` and the `date`. Because the toggle and the amount are read-only on pair-locked rows, the payload keeps the original values, so the server does not see a sign flip.
- **Depends on #183 and #184** being merged first.
