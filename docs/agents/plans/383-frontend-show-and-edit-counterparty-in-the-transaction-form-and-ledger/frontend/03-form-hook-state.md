# Form hook state and handler wiring

Add `counterpartyOpen` state and a `toggleCounterparty` action to `useLedgerForm.js`, mirroring
`notesOpen`/`toggleNotes` exactly, and wire the new handler into `detailHandlers.js` the same
way `onToggleNotes` is wired today.

- `initialLedgerForm` (lines 10-22) — add `counterpartyOpen: false` alongside `notesOpen: false`.
- `startEdit` (lines 38-48) — add `counterpartyOpen: Boolean(transaction.counterparty)`
  alongside `notesOpen: Boolean(transaction.notes)`.
- `ledgerFormActions` — add `toggleCounterparty: () => setForm((form) => ({ ...form,
  counterpartyOpen: !form.counterpartyOpen })),` alongside the existing `toggleNotes` (line 57);
  update the function's `@returns` JSDoc type union (lines 31-32) to list
  `toggleCounterparty: Function` too.
- `detailHandlers.js`'s `formHandlers` — add `onToggleCounterparty: () =>
  actions.toggleCounterparty(),` right after the existing `onToggleNotes: () =>
  actions.toggleNotes(),` (line 18).

## Files to Change

- `frontend/assets/js/components/resources/bank/common/detail/hooks/useLedgerForm.js` —
  `initialLedgerForm`, `startEdit`, `ledgerFormActions.toggleCounterparty`.
- `frontend/assets/js/components/resources/bank/common/detail/controllers/detailHandlers.js` —
  `formHandlers.onToggleCounterparty`.
- `frontend/specs/assets/js/components/resources/bank/common/detail/hooks/useLedgerFormSpec.js`
  — extend the initial-state and `startNew` assertions with `counterpartyOpen: false`; add a
  `toggleCounterparty` test mirroring `'toggles the notes'`; add `startEdit` tests mirroring
  `'loads a transaction, opening Notes when present'` and `'keeps Notes closed for a transaction
  without notes'` for `counterparty`.
- `frontend/specs/assets/js/components/resources/bank/common/detail/controllers/detailHandlersSpec.js`
  — add `'toggleCounterparty'` to the `actions` spy object (line 18) and a test mirroring the
  existing `onToggleNotes` one (calls `build().onToggleCounterparty()`, asserts
  `deps.actions.toggleCounterparty` was called).
