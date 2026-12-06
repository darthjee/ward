# Completed specs, cleanup and PR

- `specs.md`: add a `Linked transfers` row at the top of **Completed specs** (same format as
  the Reconciliation row): feature "Linked transfers (same-owner pairs: create, mirrored edit,
  delete-both, pair lock, link / unlink, bill payments)", folded into
  `modules/bank/transfers.md`, `modules/bank/transactions.md`, `modules/bank/reconciliation.md`,
  `modules/bank/bills/payments.md`, `modules/bank/ui.md`, `backend/routes/bank/transfers.md`,
  `architecture/caching.md`; epic `#86`; follow-up the recurring-transfers epic from step 06.
  Active specs stays "none".
- Transient material: list `docs/agents/issues/` and `docs/agents/plans/`; remove any file that
  existed only for #180–#186. Keep #187's own issue and plan files. (At planning time there are
  none to remove.)
- Final checks from `plan.md`'s CI Checks (links resolve, no stale #86 deferral).
- PR body: `Closes #187` and `Closes #86` (#86's last sub-issue).

## Files to Change

- `docs/agents/specs.md` — Completed specs row.
- `docs/agents/issues/`, `docs/agents/plans/` — only if leftover #180–#186 files appear.
