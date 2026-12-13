# Retarget inbound links and update doc trees

Retarget every inbound anchor link that points at a moved section:

- `reconciliation.md#lock-matrix` → `reconciliation/lifecycle-and-locks.md#lock-matrix` in
  `modules/bank/transactions.md` (lines 75, 105), `modules/bank/transfers.md` (lines 6, 111),
  `modules/bank/provider-expense.md` (line 128).
- `../reconciliation.md#lock-matrix` → `../reconciliation/lifecycle-and-locks.md#lock-matrix` in
  `modules/bank/bills/payments.md` (line 26).
- `reconciliation.md#reconciliation-entity` → `reconciliation/model.md#reconciliation-entity` in
  `modules/bank/transactions.md` (line 96).

Plain links to `reconciliation.md` stay on the index (see plan Notes).

Doc trees:

- `docs/agents/index.md` — under Bank (after Bills and its children, before UI), add
  `- [Reconciliation](modules/bank/reconciliation.md)` with four nested entries: Model,
  Lifecycle and locks, Operations, Decisions.
- `docs/agents/folder-structure.md` — in the `modules/` row, change the bank list to include
  `reconciliation.md` with `reconciliation/model.md`, `reconciliation/lifecycle-and-locks.md`,
  `reconciliation/operations.md`, `reconciliation/decisions.md` (same style as `bills.md with ...`).
- `docs/agents/modules/bank.md` line 31 — keep the link; extend the description to mention the
  sub-docs, e.g. "... concurrency (index plus `reconciliation/` sub-docs: model, lifecycle and
  locks, operations, decisions)".

## Files to Change
- `docs/agents/modules/bank/transactions.md` — retarget 2 `#lock-matrix` links and 1 `#reconciliation-entity` link
- `docs/agents/modules/bank/transfers.md` — retarget 2 `#lock-matrix` links
- `docs/agents/modules/bank/provider-expense.md` — retarget 1 `#lock-matrix` link
- `docs/agents/modules/bank/bills/payments.md` — retarget 1 `#lock-matrix` link
- `docs/agents/index.md` — add Reconciliation and its four sub-docs under Bank
- `docs/agents/folder-structure.md` — list the new sub-pages in the `modules/` row
- `docs/agents/modules/bank.md` — mention the sub-docs in the Reconciliation row
