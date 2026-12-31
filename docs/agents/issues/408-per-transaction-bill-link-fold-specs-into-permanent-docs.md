## Description

Last sub-issue of [Epic #140 — Per-transaction bill link](https://github.com/darthjee/ward/issues/140). Fold the temporary contract in `docs/agents/specs/per-transaction-bill-link/` into the permanent Bank documentation after the contract, backend and frontend sub-issues ship.

The source of truth is the pipeline spec:

- [Spec #406](https://github.com/darthjee/ward/issues/406)
- [Backend #405](https://github.com/darthjee/ward/issues/405)
- [Frontend #407](https://github.com/darthjee/ward/issues/407)

The fold follows the spec's Fold map and the pipeline lifecycle in [`docs/agents/specs.md`](https://github.com/darthjee/ward/blob/main/docs/agents/specs.md).

## Problem

`docs/agents/specs/per-transaction-bill-link/` is temporary implementation guidance. Once #405 and #407 are complete, its lasting public contract must live with the permanent Bank transaction, BillPayment, route and UI docs. Leaving the temporary folder active would duplicate the contract and allow implementation docs/spec text to drift.

## Chosen solution

Run a **docs-only fold**:

1. Verify #406 is closed, #405 and #407 are merged and their behavior matches the accepted spec.
2. Run a manual `spec_fold_check` preflight for the pipeline hub and all five parts.
3. Fold only the lasting decisions listed in the spec Fold map.
4. Add the required provenance footer to every permanent section receiving folded content.
5. Review the Future epics section; this feature declares none.
6. Move the spec row from Active specs to Completed specs.
7. Delete `docs/agents/specs/per-transaction-bill-link/` only after the destinations and index are ready in the same PR.

## Scope boundaries

**In scope**

- Permanent documentation for the derived `bill` relation.
- The source-of-truth model: `bank_bill_payments`, three transaction references and live source resolution.
- The additive transaction/detail/ledger API projection and nullable `bill` shape.
- Owner, lifecycle, cache and no-sub-ledger security rules.
- Frontend marker and existing-route drill-down presentation rules.
- Completed-spec index entry, provenance footers and spec-folder deletion.
- Review of deferred/future product concerns.

**Out of scope**

- Backend or frontend implementation changes.
- A schema migration, backfill or join-table change.
- Manual bill assignment/unassignment.
- Retroactive tagging of hand-entered transactions.
- Ledger filtering/search or a per-bill sub-ledger.
- Card statements ([#91](https://github.com/darthjee/ward/issues/91)).
- Archive-an-individual-bill behavior ([#141](https://github.com/darthjee/ward/issues/141)).
- New module, event, background process or API route.
- Editing closed/history issues or implementation sub-issue descriptions.
- Folding test matrices or implementation delivery notes as permanent product policy.

## Alternatives considered

- **Keep the spec folder and duplicate content into permanent docs** — rejected: temporary and permanent contracts would drift and the fold lifecycle would remain incomplete.
- **Fold the implementation test matrices unchanged** — rejected: test placement and command details belong to implementation/test docs, not durable product policy.
- **Do not remove the spec folder** — rejected: it would remain an obsolete second source of truth after fold.
- **Create epics for manual assignment or ledger filtering** — rejected: the spec explicitly declares no Future epics, and those ideas are not accepted subfeatures of #140.
- **Copy every detail into one Bank page** — rejected: the existing modular docs already separate transaction data/routes, BillPayment lifecycle and UI presentation.
- **Store the bill relation on `bank_transactions` during fold** — rejected: it changes the implementation decision and would duplicate `bank_bill_payments` source-of-truth data.

## Permanent fold destinations

Carry the spec Fold map exactly:

| Spec content | Permanent destination |
|---|---|
| Hub Goal, Scope and Decision summary | `docs/agents/modules/bank/transactions.md` and `docs/agents/modules/bank/bills.md` |
| `model.md` | `docs/agents/modules/bank/bills/payments.md` |
| `api.md` | `docs/agents/backend/routes/bank/transactions.md` |
| `lifecycle.md` | `docs/agents/modules/bank/transactions.md` and `docs/agents/modules/bank/bills/payments.md` |
| `security.md` | `docs/agents/modules/bank/bills.md` and `docs/agents/modules/bank/transactions.md` |
| `testing.md`: Backend test matrix | `drop` |
| `testing.md`: Frontend test matrix | `docs/agents/modules/bank/ui.md` |

Every permanent section that receives folded content ends with:

```text
> Folded from spec `docs/agents/specs/per-transaction-bill-link/README.md` by #408.
```

## Preflight: `spec_fold_check`

Before folding, verify all of the following:

- The spec hub Status is `Ready` or `Implementing`, never `Drafting`.
- #406 is closed.
- #405 and #407 are merged/closed before fold work begins.
- #405 and #407 behavior matches the accepted spec; material drift must be reconciled in #405/#407 or #406, never silently document drift.
- Every `##` section in the hub and every part listed under `## Parts` has a Fold map row or covered section.
- `testing.md` backend content is dropped and frontend presentation rules go only to the permanent UI doc.
- Every destination exists or is intentionally created.
- The Future epics section says `None`; no duplicate or speculative follow-up epic is created.
- The implementation and spec no longer disagree about source identity, projection shape or lifecycle.

At present the repository has no executable `spec_fold_check`; use a manual coverage and final diff/link review until that command exists.

## Durable contract to fold

Do not shorten or contradict these accepted decisions:

- The relation is derived from `bank_bill_payments`; it is not stored on `bank_transactions` or in a join table.
- `payment_transaction_id`, `withdrawal_transaction_id` and `charge_transaction_id` are the transaction source columns.
- The public projection is nullable `bill` on transaction detail/create/update and ledger transaction rows.
- Ordinary and virtual opening rows use `bill: null` / no opening relation key as specified.
- `provider_bill`, `bill` and `debt` are the exact kinds; `id`, `description` and nominal `due_date` are live/nominal values.
- Resolution is owner-scoped and batched; no per-row source query is allowed.
- Request DTOs continue to reject `bill`; it is never a writable field.
- `payment_generated`, `transfer`, `reconciliation` and accountant hand-off remain independent fields.
- Transaction edits do not change source identity or nominal due date.
- Undo, archive, schedule edits, reconciliation and transfer operations preserve/remove the projection according to existing lifecycle rules.
- Stale or foreign source data returns `bill: null`, never a guessed route or leaked source.
- Existing `user-scoped`/`never` cache behavior and Navi warm-up scope remain unchanged.

If implementation tests/code expose a material deviation, stop the fold and reconcile the spec plus implementation issues first. Do not encode accidental behavior as permanent policy.

## Edge cases

- #405 or #407 is open: do not fold yet.
- #406 is closed but the spec remains `Drafting`: do not fold until the implementation/sub-issue lifecycle moves it to `Ready` or `Implementing`.
- A source is deleted or unreadable: permanent docs record `bill: null`; do not preserve stale route guesses.
- A charge is deleted or sent to the accountant: payment/withdrawal links remain independently defined.
- Undo deletes the BillPayment and linked transaction rows: stale projections disappear through deletion, not reconciliation or manual cleanup.
- A recurring bill becomes off-schedule or is renamed: nominal due date and source ID remain independent from live display text/schedule edits.
- Archived sources remain readable only through existing history behavior; no new archive link is introduced.
- Cross-owner/cross-context transaction IDs remain uniform 404/403 and return no source object.
- A permanent doc already has a provenance footer: append one fold footer consistently and avoid duplicate or unrelated footers.
- The spec folder deletion and index move must occur in the same PR; no active row may reference a deleted folder.

## Backward compatibility

- Existing transaction detail/create/update response fields remain intact; `bill` is additive and nullable.
- Existing request DTOs remain strict and reject `bill`.
- Existing ledger pagination, 50-row pages and running-balance SQL remain unchanged.
- Existing BillPayment keys and transaction columns remain unchanged; no migration or backfill is folded.
- Existing transfer, reconciliation, payment-generated and accountant-hand-off fields remain independent.
- Existing cache classes and owner/role behavior remain unchanged.
- Closed issue descriptions keep their links to the removed spec; the provenance footer provides the permanent destination for future readers.

## Testing strategy

- Preflight verifies spec Status, issue prerequisites, Fold map coverage and destination existence.
- Verify every permanent destination link resolves and the moved Completed spec entry is correct.
- Verify the spec hub and all parts are deleted only after permanent docs/index are written.
- Verify no implementation test matrix or transient PR delivery note was copied into permanent docs.
- Verify no Future epic is created because this spec has `None`.
- Run docs/link/diff validation through project-approved tooling only. If no docs command exists, use final `rg`/diff review; do not invoke package managers or language runtimes directly on the host.
- This issue is docs-only: no backend/frontend suite is added unless the fold reveals a material implementation/spec inconsistency that must be returned to #405/#407.

## Owning module and data flow

- **Architect** owns the permanent wording and fold lifecycle.
- **Bank** owns the derived data model, transaction projections and BillPayment lifecycle.
- **Frontend UI** owns only presentation and existing-route drill-down rules.
- No new module, table, service, event or runtime dependency is introduced.

## Data sensitivity and ownership

- Fold only public-policy content, not owner ids, account numbers, tax ids or notes.
- Preserve owner inheritance through `bank_accounts` and uniform owner/role behavior.
- The public bill object exposes only source kind, source id, live description/name and nominal due date.
- Permanent docs must continue to prohibit owner leakage and guessed routes for stale/foreign sources.

## Performance and memory

- The fold adds no runtime code or dependencies.
- Permanent docs retain the batched ledger projection and no-per-row-query rule.
- No process, queue, cache key or in-memory frontend source store is added.
- The 512 MB free-tier constraint remains unaffected by the docs-only change.

## Caching

- Transaction detail and ledger GET routes remain `user-scoped`.
- Bill/payment writes remain `never` and invalidate the owner prefix.
- No public route or Navi warm entry is added.
- Permanent route docs must not imply a cache-key change for the additive `bill` field.

## Acceptance criteria

- [ ] #406 is closed and #405/#407 are merged/closed before the fold starts.
- [ ] The spec hub passes manual `spec_fold_check` preflight and is `Ready` or `Implementing`.
- [ ] Every lasting section in the Fold map is folded into the listed permanent destinations.
- [ ] Every receiving permanent section carries the required provenance footer.
- [ ] Implementation-only backend/frontend test matrices are dropped or kept only in implementation docs, not copied as permanent policy.
- [ ] Permanent docs preserve the derived model, nullable API shape, lifecycle, ownership and caching decisions.
- [ ] No migration/backfill, join table, manual assignment, filtering or sub-ledger behavior is documented as implemented by this feature.
- [ ] The Future epics section is reviewed and no follow-up epic is created.
- [ ] `docs/agents/specs/per-transaction-bill-link/` is deleted only in the same PR that updates the permanent docs and index.
- [ ] The Active specs row is removed and a Completed specs row is added with #140 and permanent destinations.
- [ ] The final diff is docs-only, with no implementation source/migration/test behavior changes.
- [ ] Permanent link/index/provenance review passes.

## Follow-up epics

None. Manual assignment and ledger filtering are separate product ideas, not required subfeatures of #140, and the spec declares no Future epics.

## Responsible agent

**architect**, with **data-access**, **backend**, **frontend**, **security** and **bank documentation** review for fidelity only.

