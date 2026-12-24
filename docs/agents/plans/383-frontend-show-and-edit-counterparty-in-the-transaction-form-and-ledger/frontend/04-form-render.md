# Form rendering

Add the Counterparty field and its toggle button to `LedgerFormHelper.jsx`, mirroring Notes
exactly except for the input type.

- Add `renderCounterparty(state, onChange)` directly below `renderNotes` (lines 125-135), gated
  on `state.form.counterpartyOpen` instead of `notesOpen`, wrapping a single
  `renderControl({ name: 'counterparty', label: 'Counterparty', type: 'text' }, state, onChange)`
  call in the same `<div className="row mt-2">` wrapper `renderNotes` uses — a single-line
  `text` input, not a `textarea` (the issue is explicit that, unlike notes, counterparty is one
  line).
- `renderButtons` (lines 144-156) — add a second `<Button size="sm" variant="link"
  aria-expanded={form.counterpartyOpen} onClick={handlers.onToggleCounterparty}>` right after
  the existing Notes toggle button, with label `form.counterpartyOpen ? 'Hide counterparty' :
  'Counterparty'`.
- In the component's `render` (around lines 175-199), call `renderCounterparty` right after
  `renderNotes`, keeping the in-form field-row order consistent with the Notes-then-Counterparty
  button order: `{renderNotes(state, handlers.onFieldChange)}
  {renderCounterparty(state, handlers.onFieldChange)}{renderButtons(form, handlers)}`.
- The `handlers` prop JSDoc (lines 171-172) currently lists `onSubmit, onFieldChange,
  onDirectionChange, onToggleNotes, onCancelEdit` — add `onToggleCounterparty`. Step 03 already
  wires `detailHandlers.js`'s `onToggleCounterparty` into the `actions.toggleCounterparty` from
  the hook, so no further wiring is needed here — just the JSDoc and the new render calls.

## Files to Change

- `frontend/assets/js/components/resources/bank/common/detail/helpers/LedgerFormHelper.jsx` —
  `renderCounterparty`, `renderButtons`, `render`, `handlers` JSDoc.
- `frontend/specs/assets/js/components/resources/bank/common/detail/helpers/LedgerFormHelperSpec.js`
  — extend the `'hides the notes field until toggled'`-style assertions with a
  `counterpartyOpen`/`id="ledger-counterparty"` case; extend the `handlers` spy object (line 29)
  with `onToggleCounterparty` and add an `expect(handlers.onToggleCounterparty).toHaveBeenCalled();`
  line inside `'wires the toggle buttons'` (lines 81-91), which already blindly invokes every
  clickable control; if a `named('notes').props.readOnly` assertion exists for locked rows
  (around line 159+), add the equivalent for `named('counterparty')`.
