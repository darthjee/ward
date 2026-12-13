# Retarget inbound links and update doc trees

Point every inbound anchored link whose section moved at its new file, and list the sub-docs in
the doc trees.

Anchored links to retarget:

- `docs/agents/backend/routes/bank/transfers.md` line 34:
  `../../../modules/bank/transfers.md#creating-a-transfer` → `../../../modules/bank/transfers/operations.md#creating-a-transfer`.
- `docs/agents/backend/routes/bank/transactions.md` line 77:
  `../../../modules/bank/transfers.md#edit-and-delete` → `../../../modules/bank/transfers/operations.md#edit-and-delete`.
  (Lines 25 and 59 link the routes doc's own `#the-transfer-field`; leave them.)
- `docs/agents/architecture/caching.md` line 111:
  `../modules/bank/transfers.md#caching` → `../modules/bank/transfers/cross-cutting.md#caching`.
- `docs/agents/modules/bank.md` line 136: `bank/transfers.md#caching` → `bank/transfers/cross-cutting.md#caching`.
- `docs/agents/modules/bank/reconciliation/lifecycle-and-locks.md` line 49 and
  `docs/agents/modules/bank/reconciliation/decisions.md` line 51:
  `../transfers.md#pair-rule` → `../transfers/model.md#pair-rule`.

Doc trees:

- `docs/agents/modules/bank.md` table row for `bank/transfers.md` (line 23): describe it as the
  overview (scope, alternatives, deferred) with sub-docs `transfers/model.md`,
  `transfers/operations.md`, `transfers/cross-cutting.md` — same wording style the
  `reconciliation.md` row uses.
- `docs/agents/index.md`: under `- [Bank](modules/bank.md)`, add a `- [Transfers](modules/bank/transfers.md)`
  entry (after Provider-expense accounts, before Bills, or wherever the bank list orders it) with
  nested `Model`, `Operations`, `Cross-cutting` entries, matching the Bills / Reconciliation nesting.
- `docs/agents/folder-structure.md` line 86: in the `modules/` row, add `transfers.md` with
  `transfers/model.md`, `transfers/operations.md`, `transfers/cross-cutting.md` to the bank list.

## Files to Change
- `docs/agents/backend/routes/bank/transfers.md` — `#creating-a-transfer` link target.
- `docs/agents/backend/routes/bank/transactions.md` — `#edit-and-delete` link target.
- `docs/agents/architecture/caching.md` — `#caching` link target.
- `docs/agents/modules/bank.md` — `#caching` link target and transfers table row.
- `docs/agents/modules/bank/reconciliation/lifecycle-and-locks.md` — `#pair-rule` link target.
- `docs/agents/modules/bank/reconciliation/decisions.md` — `#pair-rule` link target.
- `docs/agents/index.md` — transfers entry and sub-doc entries.
- `docs/agents/folder-structure.md` — transfers sub-docs in the `modules/` row.
