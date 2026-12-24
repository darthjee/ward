# Update the module docs and the `TransferLinkWriter` comment

Reflect the shipped field in the two module docs the issue names, and fix the one stale doc
comment that lists untouched fields by name.

## Files to Change

- `docs/agents/modules/bank/transactions.md` —
  - "Transaction entity" table: add a `counterparty` row right after `notes`, e.g.
    `| \`counterparty\` | no | yes | Trimmed, blank → \`null\`, at most 255 characters |`.
  - Remove the inline sentence right after the table, `Deferred: *Counterparty / payee*
    ([#87](https://github.com/darthjee/ward/issues/87)).` — keep the rest of that sentence
    ("Receipts on transactions are the *Receipts / attachments* epic
    ([#96](https://github.com/darthjee/ward/issues/96)).").
  - Bottom `## Deferred` list: reword (do not delete) the `- Counterparty / payee:
    [#87](https://github.com/darthjee/ward/issues/87)` line to name only what is still deferred
    under #87 now that the plain free-text field has shipped — a payee catalogue entity,
    search/filtering, and analytics by counterparty (per the issue's *Out of scope*), e.g.
    `- Payee catalogue, search and analytics by counterparty:
    [#87](https://github.com/darthjee/ward/issues/87)`.
- `docs/agents/modules/bank/reconciliation/lifecycle-and-locks.md` —
  - "Lock matrix" table header: change `` PATCH `description` / `notes` `` to
    `` PATCH `description` / `notes` / `counterparty` ``.
  - Pair-rule prose: change `` `date` / `description` / `notes` edits check only the edited
    side `` to `` `date` / `description` / `notes` / `counterparty` edits check only the edited
    side ``.
- `backend/src/bank/transfer-links/transfer-link.writer.ts` — in the class doc comment (around
  line 37), change `"amounts, dates, descriptions, notes and statement ticks"` to `"amounts,
  dates, descriptions, notes, counterparties and statement ticks"`. Comment-only; no code
  change, since this writer never reads or writes `counterparty`.
