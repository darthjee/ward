# Bank — Reconciliation — Decisions

Part of [Reconciliation](../reconciliation.md). Product decisions, scope, alternatives considered and deferred work.

## Product decisions

| Decision | Choice |
|---|---|
| Shape | Flag plus statement checkpoint (not flag only, not import) |
| Tick storage | Nullable `reconciliation_id` FK on `bank_transactions` |
| States | `open` → `finished`, and undo returns to `open` |
| Lock | `amount` / `date` / delete of rows cleared into a finished statement |
| Lock bypass | None, `admin` included |
| Opening anchor | Locked once any statement exists, open or finished |
| Ordering | Statements are chronological; only the latest finished one can be undone |
| Balances | Still computed; no per-statement opening balance stored (checkpoint anchors rejected) |
| Mismatch surfacing | See [Mismatch surfacing](../reconciliation.md#mismatch-surfacing) |

**In scope:** a per-transaction cleared marker (`reconciliationId`), a per-account statement
record, the reconcile workflow with a live difference, the lock rules, undo, history, and the UI
on the shared `bank/common` detail page, for all four account types.

**Out of scope:** statement import, cross-account reconciliation (linked transfers add only the [pair rule](lifecycle-and-locks.md#pair-rule-linked-transfers); each side reconciles against its own statement), currency
conversion, auto-creating missing transactions from the statement, and drilling from the history
to a filtered ledger. See [Deferred](#deferred).

## Alternatives considered

- **Flag only** (cleared flag and cleared balance, compared by eye): rejected. Ward never knows
  the statement balance, so it cannot surface a mismatch itself.
- **Flag plus statement plus import**: rejected. Parsers, fuzzy matching and an
  upload surface are a much larger, separate concern.
- **Full lock** (no edit at all on a cleared row): rejected. It blocks harmless typo fixes in
  description and notes.
- **Soft lock** (edit allowed, the row is un-cleared and the statement flagged broken): rejected.
  It reintroduces the silent drift this feature exists to remove.
- **Checkpoint anchors** (each finished statement becomes a new balance anchor): rejected.
  (1) There is no second source of truth: no stored per-statement balance can drift from the
  ledger. (2) Undo stays a plain revert of the latest statement, with no re-anchoring to unwind.
  (3) The cleared-row locks already protect the history that a checkpoint would freeze.

## Deferred

Follow-up epics:

- Statement import (OFX / CSV upload and automatic matching): [#175](https://github.com/darthjee/ward/issues/175)
- Statement-to-ledger drill-down (open the ledger filtered to one statement's rows): [#176](https://github.com/darthjee/ward/issues/176)
- Statement audit log (who started, ticked, finished, undid and cancelled a statement; overlaps
  [#95](https://github.com/darthjee/ward/issues/95)): [#177](https://github.com/darthjee/ward/issues/177)
- Cross-account reconciliation of linked transfers (each side clears against its own statement;
  the counterpart only shows as a marker, see [Transfers](../transfers/model.md#pair-rule))
- Currency conversion: [#88](https://github.com/darthjee/ward/issues/88)
