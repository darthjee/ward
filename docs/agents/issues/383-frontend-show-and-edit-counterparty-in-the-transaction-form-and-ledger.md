# Issue: Frontend: show and edit `counterparty` in the transaction form and ledger

## Description

Adds the `counterparty` field — added to the backend by the sibling sub-issue of #87 that adds
it to `Transaction` — to the shared inline transaction form (`bank/common`, used by every
account type's ledger) and to the ledger row display. Part of #87 (Counterparty / payee on
transactions).

## Problem

Once the backend accepts and returns `counterparty`, there is no way for a user to enter or see
it: the inline form (`LedgerFormHelper.jsx`) only has Date, Direction, Amount, Description and a
toggled Notes field, and the ledger table (`LedgerTableHelper.jsx`) only renders
description/notes beneath each row.

## Expected Behavior

- The inline transaction form (create and edit) gets an optional `Counterparty` field, revealed
  by its own toggle next to the existing Notes toggle — mirroring exactly how Notes already
  works, not merged into the same toggle.
- A set `counterparty` shows as a small muted line under the row's description, between the
  description and the notes line.
- Editing a transaction that already has a `counterparty` opens the form with that toggle
  already expanded (same as Notes today).

## Solution

### Scope

**In scope — exact touch points** (`frontend/assets/js/`):

- `client/bank/BankClient.js` — add `'counterparty'` to the `TRANSACTION_FIELDS` whitelist
  (line 8); without this the client-side whitelist silently strips the field from every
  create/update request, however the form sends it.
- `components/resources/bank/common/detail/controllers/ledgerFormFields.js`:
  - `emptyLedgerValues` / `valuesFromTransaction` — add `counterparty: transaction.counterparty ?? ''`.
  - A `counterpartyValue(counterparty, editing)` helper mirroring `notesValue` exactly: trimmed;
    blank → `null` on edit, `undefined` (omitted) on create.
  - `validateLedgerValues` — include `counterparty` in the body the same way `notes` is added,
    no client-side length check (same as `notes` today — the 255-char bound surfaces through
    the backend's 400 via `BankErrorAlert`, consistent with the Edge cases below).
- `components/resources/bank/common/detail/hooks/useLedgerForm.js`:
  - `initialLedgerForm` — add `counterpartyOpen: false`.
  - `startEdit` — add `counterpartyOpen: Boolean(transaction.counterparty)`.
  - `ledgerFormActions` — add a `toggleCounterparty` action, mirroring `toggleNotes`.
- `components/resources/bank/common/detail/helpers/LedgerFormHelper.jsx`:
  - A `renderCounterparty(state, onChange)` mirroring `renderNotes`, gated on
    `state.form.counterpartyOpen`, rendering a single-line `text` input (not a textarea — unlike
    `notes`, `counterparty` is one line), in its own `row mt-2` under the main field row.
  - `renderButtons` — add a second toggle link, "Counterparty" / "Hide counterparty", after the
    existing Notes toggle; wire its `onClick` to the new `toggleCounterparty` handler.
- `components/resources/bank/common/detail/helpers/LedgerTableHelper.jsx`:
  - A `renderCounterparty(counterparty)` mirroring `renderNotes` (returns `null` when falsy),
    rendered immediately after the description and *before* `renderNotes(transaction.notes)` in
    `renderRow`, so the order reads description → counterparty → notes → markers. Render it
    with a short label prefix (`Counterparty: <value>`) so it isn't mistaken for a second
    description or for notes, since both are otherwise bare muted text in the same spot.

**Not touched, and why:**

- `docs/agents/modules/bank/ui.md` — **not updated**. Its Ledger bullet already omits `notes`
  (it only lists "date, description, amount, running balance"), so it isn't an itemized field
  list to begin with; adding `counterparty` there alone, while `notes` stays absent, would be
  inconsistent. (This corrects the original split draft, which assumed such a list existed.)
- `components/resources/bank/common/transfers/TransferForm.jsx` /
  `client/bank/TransfersClient.js` — the dedicated transfer-creation form and its
  `TRANSFER_FIELDS` whitelist are a separate code path (creates both sides of a linked transfer
  through its own route) and out of scope for this issue. A transfer's rows can still get a
  `counterparty` afterwards through the ordinary inline edit form (same `PATCH` route, already
  covered above) — consistent with #87's decision that the field is "optional and independent
  of the `transfer` relationship."
- `isDirty`/`confirmDiscard` (`ledgerFormFields.js`) — already generic over every key in
  `values`, so `counterparty` is covered automatically; no change needed.

**Out of scope:**

- Any backend change — done by the sibling sub-issue of #87 this issue depends on.
- Search, filter, autocomplete, or payee history — out of scope for the whole epic (#87).

### Alternatives considered

- **One combined toggle for Notes and Counterparty** (a single "More" link revealing both
  fields) — rejected: it would require renaming the existing `notesOpen`/`toggleNotes`
  plumbing, touching code that works today, for a cosmetic saving of one button; a second,
  independent toggle is a pure addition with zero risk to the existing Notes behavior.
- **Showing `counterparty` always inline** next to Date/Direction/Amount/Description — rejected:
  that row is already tight (five controls at various widths); an optional field used
  occasionally belongs behind a toggle, like `notes`.
- **No label prefix in the ledger row** (bare text, like `notes`) — rejected: with both
  `counterparty` and `notes` as bare muted text stacked under the description, a reader can't
  tell which is which; a short `Counterparty:` prefix costs nothing and removes the ambiguity.

### Edge cases

- Blank `counterparty` — field stays closed by default on create, and empty on edit; nothing
  renders in the ledger.
- Over 255 characters — the existing 400 from the backend surfaces through the standard error
  alert (`BankErrorAlert`), the same path `description` already uses; no separate client-side
  cap.
- A transaction with `counterparty` but no `notes` (or vice versa) — each toggle opens
  independently, based on its own field; the other field's toggle stays collapsed.
- Discarding an open-but-empty Counterparty toggle — no dirty-check difference from any other
  field; `isDirty` already compares every key generically.

### Testing strategy

Update the existing specs for every file above:

- `ledgerFormFieldsSpec.js` — `counterpartyValue` behavior (trim, blank → `null`/`undefined`),
  `validateLedgerValues` includes it in the body, `valuesFromTransaction` reads it.
- `useLedgerFormSpec.js` — `counterpartyOpen` initial/edit state, `toggleCounterparty`.
- `LedgerFormHelperSpec.js` — the toggle renders/hides the field, submits the typed value.
- `LedgerTableHelperSpec.js` — a row with `counterparty` renders the prefixed line in the right
  position; a row without it renders nothing extra.
- `BankClientSpec.js` — `counterparty` survives the `TRANSACTION_FIELDS` whitelist on create and
  update.

### Performance & security considerations

No new dependency. Rendered through React's default escaping, same as `description`/`notes`; no
new attack surface.

### Owning module

Frontend only (`bank/common` components, shared by every account type); no new module.

### Data sensitivity & ownership

Unchanged from the backend decision (#87): organization-scoped financial data, rendered only to
members of the owning organization, with no masking (same as `notes`).

### Memory footprint

None.

### Caching

Not applicable — a frontend-only change; no cache class is affected.

### Dependencies

Depends on the backend sub-issue of #87 that adds the `counterparty` field — the API must accept
and return it before this form can send or receive it.

## Benefits

Makes the new field usable: the backend data model is otherwise invisible to the user, and this
mirrors the existing Notes pattern closely enough that the change is small and low-risk.

## Reference

- Epic: #87
