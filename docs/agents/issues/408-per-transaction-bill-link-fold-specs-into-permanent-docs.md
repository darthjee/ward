# Per-transaction bill link — fold specs into permanent docs

## Context

Last sub-issue of epic [#140 — Per-transaction bill link](https://github.com/darthjee/ward/issues/140).
The contract spec lives in `docs/agents/specs/per-transaction-bill-link/` and is temporary: once the
feature ships, its lasting content belongs in the permanent Bank docs.

Prerequisites: the contract spec [#406](https://github.com/darthjee/ward/issues/406), backend
[#405](https://github.com/darthjee/ward/issues/405) and frontend
[#407](https://github.com/darthjee/ward/issues/407). The fold happens only after #405 and #407 ship.

## What needs to be done

Docs only, owned by the `architect` agent. Follow the spec's Fold map and the Feature Specs
lifecycle in `docs/agents/specs.md`.

Fold the lasting content into:

- `docs/agents/modules/bank/transactions.md` — derived bill relation, no sub-ledger and lifecycle.
- `docs/agents/modules/bank/bills/payments.md` — payment/withdrawal/charge transaction traceability.
- `docs/agents/modules/bank/bills.md` and `docs/agents/modules/bank/ui.md` — source-bill and ledger
  presentation rules.
- `docs/agents/backend/routes/bank/transactions.md` — additive `bill` response field and examples.

The spec files, delivery history and no-longer-active implementation decisions are dropped, not
copied wholesale.

Review the Future epics table: no epic is created for manual assignment or ledger filtering unless
the implementation uncovers a genuinely separate product need.

## Acceptance criteria

- [ ] The lasting content is folded into the destinations above.
- [ ] Every folded section carries the required provenance footer.
- [ ] The Future epics table is reviewed.
- [ ] `docs/agents/specs/per-transaction-bill-link/` is deleted and its index row moves to
      Completed specs.
