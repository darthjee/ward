# Frontend Plan: Linked transfers: frontend transfer form and client

Main plan: [plan.md](plan.md)

## Overview

Add the client call and the inline Transfer form for linked transfers (#185, epic #86). The form lives in `components/resources/bank/common/transfers/` and is rendered by the shared `AccountDetailHelper`, so every eligible account type gets it with no per-type code.

## Context

- Backend route (from #183): `POST <base>/accounts/:accountId/transfers.json`, path account = **source**. Body: `{ destination_account_id, amount, date, description?, notes? }`. Success is `201 { transfer: { id, source, destination } }`. Errors: 422 `TRANSFER_SAME_ACCOUNT` / `ACCOUNT_NOT_FOUND` / `CURRENCY_MISMATCH`, 409 `ACCOUNT_ARCHIVED`, 400 validation, 403. The POST is `X-Skip-Cache` and invalidates the owner prefix server-side.
- `AccountDetailHelper.jsx` is a plain render helper (no hooks) and already sits at 266 of the 300 max-lines. The new UI therefore has to be a **self-contained component with its own hook**, like `common/reconciliation/StatementsHistory.jsx`, rendered from the helper with a single JSX line.
- The specs only render with `renderToStaticMarkup`: effects never run and state never re-renders. All logic (validation, payload, error placement, the destination load) must live in pure modules, controllers, or exported effect/loader builders that specs call directly. The lazy load is triggered from the **open handler**, not from a `useEffect` keyed on `open`.
- Patterns to copy:
  - client: `client/ReconciliationsClient.js` plus `accountBodies.js` `whitelist` / `accountPath`;
  - destination loader: `common/form/hooks/usePayingAccounts.js` plus `common/runLoad.js`;
  - independent inline form: `investments/common/hooks/useUpdateValueForm.js`, `UpdateValueController.js` and `UpdateValueForm.jsx`;
  - error placement map: `bills/pages/controllers/BillFormController.js` `ERROR_PLACEMENTS`;
  - error classification and display: `common/bankErrors.js` `classifyError` and `common/BankErrorAlert.jsx`;
  - amounts and dates: `common/amounts.js` `parseAmount` and `common/dates.js` `localToday` / `isAfterLocalToday`.

## Steps

- [01 — TransfersClient](frontend/01-transfers-client.md)
- [02 — Destination list (pure filter + loader hook)](frontend/02-transfer-destinations.md)
- [03 — TransferFormController (validation, payload, errors)](frontend/03-transfer-form-controller.md)
- [04 — useTransferForm hook and TransferForm component](frontend/04-transfer-form-component.md)
- [05 — Wire into the detail page (canWrite + AccountDetailHelper)](frontend/05-wire-detail-page.md)

## CI Checks

- `frontend`: `docker-compose run --rm ward_fe yarn coverage` (CI job: `jasmine`)
- `frontend`: `docker-compose run --rm ward_fe yarn lint` (CI job: `frontend-checks`). Lint limits are complexity 10, max-lines 300 and max-depth 4.

Never run `yarn` on the host.

## Notes

- **Dependency:** at planning time only #182 (migration + entity) is on `main`, and the #183 route is not merged yet. The frontend work is fully testable with stubbed `fetch` / spied clients and can land independently, but a manual end-to-end check needs #183.
- **400 validation → field:** `ApiError` carries only `status`, `message`, `code` and `details`, with no field name, and the backend's 400 body has no per-field info. Placing 400s on "the matching field" generically is not possible today. Decision for v1: show 400s in the form alert with the server's `messages` (as `LedgerFormController` does), keeping the values. The client-side validation already catches the realistic field errors first. If #183 turns out to return stable per-field codes, add them to the placement map instead.
- **Empty optional fields (single owner: `TransfersClient`):** `whitelist` / `pickDefined` drop only `undefined`, so `TransfersClient` trims `description` / `notes` and maps blank or whitespace-only values to `undefined` itself. That rule lives only in the client (tested there), as the issue asks. `TransferFormController` passes both fields as typed; it trims a local copy of the description only to check the 255-character limit.
- **409 `ACCOUNT_ARCHIVED`:** the page reload archives the account in view, so the Transfer form unmounts and its alert is not seen. The header's existing `ARCHIVED_BANNER` carries the message instead; the form alert only shows if that reload fails. See step 03.
- **Destination load races:** the load is click-triggered (no effect, no cleanup), so a request-sequence counter makes only the latest `load()` write state. See step 02.
- The `CURRENCY_MISMATCH` message embeds the source currency, so placements need message functions (or a resolver taking the account), not static strings as in `BillFormController`.
- The Transfer row gets its own `<div>` placed right after the `renderShortcuts` slot (a second row on debts and investments, the only row on regular accounts). Putting the button inside each type's existing bar would need a new slot mechanism and is not worth it.
- The issue's `canWrite` in `useAccountDetail` is required. Existing shortcuts and the ledger form stay ungated (unchanged behaviour).
- After this lands, `cache` has nothing to do (no new GET, the POST is never-cached). Docs for the epic are #187, out of scope here.
