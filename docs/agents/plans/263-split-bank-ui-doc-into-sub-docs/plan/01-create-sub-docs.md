# Create the four sub-docs

Create `docs/agents/modules/bank/ui/` and move the sections out of `ui.md` verbatim. Each file
starts with a `# Bank — UI: <Topic>` title and a one-line intro linking back to the index
(`Part of [Bank — UI](../ui.md).`), like `bills/*.md` link back to `bills.md`. Section
headings keep their exact text so anchors are unchanged (`#providers`,
`#schedule-fields-and-bill-history`, `#linked-transfers-create-and-linked-rows`, etc.).

Sections:

- `linked-transfers.md`: "Linked transfers: link / unlink" and "Linked transfers: create and
  linked rows" (current lines 69-135).
- `reconciliation.md`: "Reconciliation" and its subsections Entry point and role gating, Start
  and edit statement form, Reconcile mode, Statements history, Ledger markers and locks,
  Errors (lines 136-211).
- `providers-and-bills.md`: "Providers" (+ "Accountant hand-off"), "Schedule fields and Bill
  history", "Add / edit bill" (lines 246-352).
- `calendar.md`: "Calendar" (lines 353-406).

When a moved `##` section becomes the file's main topic, keep it as a `##` heading under the new
`#` title rather than promoting it, so anchors stay identical.

Relative links inside the moved text gain one `../` level:

- `transfers.md` → `../transfers.md` (old lines 72, 97).
- `reconciliation.md` → `../reconciliation.md` (line 141).
- `../../backend/routes/bank/reconciliations.md` → `../../../backend/routes/bank/reconciliations.md` (line 142).
- `bills/provider-bills.md#provider-bills` → `../bills/provider-bills.md#provider-bills` (line 249).
- `provider-expense.md#preview-and-csv` → `../provider-expense.md#preview-and-csv` (line 300).
- Any other relative link found in the moved ranges follows the same rule; GitHub issue URLs
  are unchanged.

Same-page anchors that now cross files:

- In `reconciliation.md` (old line 183): `#schedule-fields-and-bill-history` →
  `providers-and-bills.md#schedule-fields-and-bill-history`.

## Files to Change
- `docs/agents/modules/bank/ui/linked-transfers.md` — new, linked transfers sections.
- `docs/agents/modules/bank/ui/reconciliation.md` — new, reconciliation UI.
- `docs/agents/modules/bank/ui/providers-and-bills.md` — new, providers, schedule fields / bill history, add / edit bill.
- `docs/agents/modules/bank/ui/calendar.md` — new, calendar page.
