# useTransferForm hook and TransferForm component

**`hooks/useTransferForm.js`**: `useTransferForm({ context, account, reload })`.

- State is `useState(() => initialTransferForm())` with an `update(patch)` merger, as in `useUpdateValueForm`.
- It composes `useTransferDestinations(context, account)` and builds the `TransferFormController` with `reloadDestinations: destinations.load`.
- It returns `{ state, destinations: destinations.state, handlers }`, where the handlers are:
  - `onTransferToggle()`: when opening, `update({ open: true })` and `destinations.load()` (lazy, reloaded on each re-open). When closing, it resets like Cancel.
  - `onTransferCancel()`: `update(initialTransferForm())`.
  - `onTransferChange(event)`: sets `values[name]` and clears that field's error.
  - `onTransferSubmit(event)`: `preventDefault()`, then `controller.submit(state.values)`. It is a no-op while `pending`.
  - `onTransferRetry()` and `onTransferDismiss()`: act on whichever error the alert is showing (see "Combined alert" below).
- It never touches the ledger form, so it is independent in both directions.
- To keep it testable without effects, export the handler builder (`buildTransferHandlers({ state, update, controller, destinations })`, where `destinations` is the full `{ state, load, dismiss }` from `useTransferDestinations`) and spec it directly.

**Combined alert.** The form has a single `BankErrorAlert` fed by two sources: the submit error (`state.error`) and the destination-load error (`destinations.state.error`). Export a pure `alertError(state, destinations)` from the hook module:

- **Priority:** the submit error wins, `state.error ?? destinations.error`. A submit error is the user's latest action and its message is the more specific one; the load error comes back as soon as the submit error is dismissed, since it is still true.
- **Retry:** `onTransferRetry()` calls `state.error.retry()` when the submit error is showing (only transient submit errors carry `retry`), otherwise `destinations.error.retry()` (which re-runs `load`). `BankErrorAlert` only shows Retry when the shown error has `retry`, so this never calls a missing function.
- **Dismiss clears both:** `onTransferDismiss()` does `update({ error: null })` **and** `destinations.dismiss()`. The user dismissed "the alert", not one of two hidden layers, so a stale load error must not pop up behind a dismissed submit error. Dismissing the load error does not reload: the select stays empty and Submit stays disabled (`groups` is `null`) until the user retries by closing and re-opening the form.

**`TransferForm.jsx`**, a self-contained component like `StatementsHistory.jsx`: `TransferForm({ context, account, reload })`.

- It calls `useTransferForm` and renders the shortcut row: `<div className="d-flex flex-wrap align-items-start gap-2 mb-2">` with a `Button size="sm" variant="outline-primary"` labelled **Transfer** (`aria-expanded` reflecting `open`).
- When open, it renders `<form aria-label="Transfer" noValidate>` (Bootstrap classes as in `UpdateValueForm`, ids prefixed `transfer-`) with:
  - `BankErrorAlert` for `alertError(state, destinations)`, with `onRetry={handlers.onTransferRetry}` / `onDismiss={handlers.onTransferDismiss}`;
  - the **Destination** `<select>` with an empty placeholder option and one `<optgroup label=…>` per group. This is new in the codebase, so write a small private `DestinationSelect` and keep it in this folder rather than extending `AccountFormSelect`. It is disabled while loading;
  - **Amount**;
  - **Date**: `type="date"`, `max={localToday()}`;
  - **Description**, with placeholder `` `Transfer to <destination name> / Transfer from <account.name>` ``. Use "Transfer to … / Transfer from …" with a generic word when no destination is chosen;
  - **Notes**: a textarea or input;
  - field errors as `is-invalid` plus `invalid-feedback`, using `readField` for safe access;
  - the hint "A transfer does not pay a scheduled occurrence — use Pay for that." when the chosen destination's type is `debt`;
  - the empty state "No other active account in `<currency>`." when `isEmpty(destinations)`;
  - **Submit**, disabled when any of these holds: `pending`; destinations `loading`; destinations **not loaded yet** (`groups === null`, which covers the render right after opening, before the click-triggered `load()` has set `loading`, and a failed load); or `isEmpty(destinations)`. Put this in an exported pure `submitDisabled(state, destinations)`. **Cancel** is never disabled.
- Split the markup into small private components to stay under complexity 10 per function.

Specs (`renderedOutput` / `renderToStaticMarkup`, mirroring the paths):

- `hooks/useTransferFormSpec.js`:
  - toggle open triggers the destination load, and re-open reloads;
  - cancel resets;
  - change clears the field error;
  - submit delegates to the controller and is guarded while pending;
  - the ledger form is not touched;
  - `alertError`: the submit error wins over the load error; the load error shows when there is no submit error; `null` when neither;
  - `onTransferRetry` calls the submit error's `retry` when it is shown, else the load error's `retry`;
  - `onTransferDismiss` clears the submit error and calls `destinations.dismiss()`, in both the "submit error shown" and "load error only" cases;
  - `submitDisabled`: true for pending, loading, `groups === null`, and an empty list; false once groups are loaded and not pending.
- `TransferFormSpec.js`, rendering with injected or static state through an exported pure `renderTransferForm(state, destinations, handlers, account)`, so specs do not depend on hooks:
  - closed: button only;
  - open: the fields, optgroups in order, the date `max`, the placeholder text, the debt hint, the empty-list message with Submit disabled, the load error alert with Retry, the submit error shown instead of the load error when both are set, Submit disabled before the first load (`groups: null`, `loading: false`), and Submit disabled while pending.

## Files to Change
- `frontend/assets/js/components/resources/bank/common/transfers/hooks/useTransferForm.js` — new hook plus the exported handler builder.
- `frontend/assets/js/components/resources/bank/common/transfers/TransferForm.jsx` — new component plus the exported pure renderer.
- `frontend/specs/assets/js/components/resources/bank/common/transfers/hooks/useTransferFormSpec.js` — new spec.
- `frontend/specs/assets/js/components/resources/bank/common/transfers/TransferFormSpec.js` — new spec.
