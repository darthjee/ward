# useTransferForm hook and TransferForm component

**`hooks/useTransferForm.js`**: `useTransferForm({ context, account, reload })`.

- State is `useState(() => initialTransferForm())` with an `update(patch)` merger, as in `useUpdateValueForm`.
- It composes `useTransferDestinations(context, account)` and builds the `TransferFormController` with `reloadDestinations: destinations.load`.
- It returns `{ state, destinations: destinations.state, handlers }`, where the handlers are:
  - `onTransferToggle()`: when opening, `update({ open: true })` and `destinations.load()` (lazy, reloaded on each re-open). When closing, it resets like Cancel.
  - `onTransferCancel()`: `update(initialTransferForm())`.
  - `onTransferChange(event)`: sets `values[name]` and clears that field's error.
  - `onTransferSubmit(event)`: `preventDefault()`, then `controller.submit(state.values)`. It is a no-op while `pending`.
  - `onTransferDismiss()`: `update({ error: null })`.
- It never touches the ledger form, so it is independent in both directions.
- To keep it testable without effects, export the handler builder (`buildTransferHandlers({ state, update, controller, destinations })`) and spec it directly.

**`TransferForm.jsx`**, a self-contained component like `StatementsHistory.jsx`: `TransferForm({ context, account, reload })`.

- It calls `useTransferForm` and renders the shortcut row: `<div className="d-flex flex-wrap align-items-start gap-2 mb-2">` with a `Button size="sm" variant="outline-primary"` labelled **Transfer** (`aria-expanded` reflecting `open`).
- When open, it renders `<form aria-label="Transfer" noValidate>` (Bootstrap classes as in `UpdateValueForm`, ids prefixed `transfer-`) with:
  - `BankErrorAlert` for `state.error ?? destinations.error`, with `onRetry` / `onDismiss`;
  - the **Destination** `<select>` with an empty placeholder option and one `<optgroup label=…>` per group. This is new in the codebase, so write a small private `DestinationSelect` and keep it in this folder rather than extending `AccountFormSelect`. It is disabled while loading;
  - **Amount**;
  - **Date**: `type="date"`, `max={localToday()}`;
  - **Description**, with placeholder `` `Transfer to <destination name> / Transfer from <account.name>` ``. Use "Transfer to … / Transfer from …" with a generic word when no destination is chosen;
  - **Notes**: a textarea or input;
  - field errors as `is-invalid` plus `invalid-feedback`, using `readField` for safe access;
  - the hint "A transfer does not pay a scheduled occurrence — use Pay for that." when the chosen destination's type is `debt`;
  - the empty state "No other active account in `<currency>`." when `isEmpty(destinations)`;
  - **Submit**, disabled when `pending`, loading, or empty, and **Cancel**.
- Split the markup into small private components to stay under complexity 10 per function.

Specs (`renderedOutput` / `renderToStaticMarkup`, mirroring the paths):

- `hooks/useTransferFormSpec.js`:
  - toggle open triggers the destination load, and re-open reloads;
  - cancel resets;
  - change clears the field error;
  - submit delegates to the controller and is guarded while pending;
  - the ledger form is not touched.
- `TransferFormSpec.js`, rendering with injected or static state through an exported pure `renderTransferForm(state, destinations, handlers, account)`, so specs do not depend on hooks:
  - closed: button only;
  - open: the fields, optgroups in order, the date `max`, the placeholder text, the debt hint, the empty-list message with Submit disabled, the load error alert with Retry, and Submit disabled while pending.

## Files to Change
- `frontend/assets/js/components/resources/bank/common/transfers/hooks/useTransferForm.js` — new hook plus the exported handler builder.
- `frontend/assets/js/components/resources/bank/common/transfers/TransferForm.jsx` — new component plus the exported pure renderer.
- `frontend/specs/assets/js/components/resources/bank/common/transfers/hooks/useTransferFormSpec.js` — new spec.
- `frontend/specs/assets/js/components/resources/bank/common/transfers/TransferFormSpec.js` — new spec.
