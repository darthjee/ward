# Ledger table rendering

Show a set `counterparty` as a small muted line under the row's description, between the
description and the notes line, in `LedgerTableHelper.jsx`.

- Add `renderCounterparty(counterparty)` mirroring `renderNotes(notes)` (lines 15-27): returns
  `null` when falsy; otherwise a `<div className="small text-muted text-break" style={{
  whiteSpace: 'pre-wrap' }}>` (same classes/style as `renderNotes`), but prefixed with a short
  label so it isn't mistaken for a second description or for notes — render `Counterparty:
  {counterparty}` (or equivalent) rather than the bare value.
- `renderRow`'s description/notes/markers cell (lines 166-173) — insert the new call between
  the description and `renderNotes`:

  ```jsx
  {transaction.description}
  {renderCounterparty(transaction.counterparty)}
  {renderNotes(transaction.notes)}
  <ClearedMarker transaction={transaction} />
  ...
  ```

  so the row reads description → counterparty → notes → markers, per the issue.

## Files to Change

- `frontend/assets/js/components/resources/bank/common/detail/helpers/LedgerTableHelper.jsx` —
  new `renderCounterparty`, `renderRow` call-site insertion.
- `frontend/specs/assets/js/components/resources/bank/common/detail/helpers/LedgerTableHelperSpec.js`
  — extend the `ROWS` fixture with rows that do/don't have `counterparty`; extend `'escapes
  descriptions and notes'` (line 165) with a `counterparty` case (e.g. `counterparty: '<i>z</i>'`)
  to confirm it's escaped too; add an assertion that a row with `counterparty` renders the
  prefixed line between description and notes, and that a row without it renders nothing extra
  (mirroring the proportionate coverage `renderNotes` already gets).
