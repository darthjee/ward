# Spec: define the per-transaction bill link contract

## Context

Part of [Epic #140: Per-transaction bill link](https://github.com/darthjee/ward/issues/140). This issue writes the one shared contract that #405 and #407 must consume before any implementation decision is made.

The pipeline spec is [`docs/agents/specs/per-transaction-bill-link/README.md`](https://github.com/darthjee/ward/blob/main/docs/agents/specs/per-transaction-bill-link/README.md). It is split by model, API, lifecycle, security and testing concerns.

`bank_bill_payments` already owns the identity of bill-generated transactions through its payment, withdrawal and charge transaction-ID columns. The contract currently lacks a precise public shape, source resolution rule and lifecycle matrix, so the backend and frontend could implement incompatible interpretations.

## What needs to be done

### Chosen solution

Derive the relationship from existing BillPayment rows. No `bank_transactions` column, join table, owner copy or BillPayment projection field is introduced.

Every bill-generated transaction and ledger row returns one nullable object:

```json
{
  "kind": "provider_bill | bill | debt",
  "id": 31,
  "description": "Internet",
  "due_date": "2026-11-08"
}
```

The values are authoritative as follows:

| Source | `kind` | `id` | `description` | Due date |
|---|---|---|---|---|
| Recurring ProviderBill | `provider_bill` | ProviderBill id | live ProviderBill description | BillPayment nominal due date |
| One-off ProviderBill | `bill` | ProviderBill id | live ProviderBill description | BillPayment nominal due date |
| Debt occurrence | `debt` | debt Account id | live debt Account name | BillPayment nominal due date |

Ordinary and opening rows have no usable bill link: transaction responses use `bill: null`, and the virtual opening row is omitted from the object contract.

### Scope boundaries

**In scope**

- Source-of-truth and migration decision.
- Exact snake-case transaction/ledger response shape.
- Recurring, one-off and debt sources.
- Payment, withdrawal and optional charge sides.
- Edit, delete, undo, reconciliation, transfer, archive, schedule and source-deletion behavior.
- Owner/security/cache/query rules.
- Backend and frontend acceptance criteria and fold map.

**Out of scope**

- Production code or migration implementation.
- Frontend presentation implementation.
- Manual assignment or unassignment.
- Retroactive linking of hand-entered transactions.
- Ledger filtering/search by bill.
- A bill sub-ledger or new module/event.
- Card statement links (#91).
- Archiving an individual ProviderBill (#141).

### Alternative solutions considered

- **Direct fields on `bank_transactions`** — rejected: duplicates BillPayment identity and creates synchronization bugs during edits and undo.
- **A separate transaction-bill join table** — rejected: redundant schema, migration and lifecycle work; BillPayment already owns the three FK references.
- **Inference from description or date** — rejected: descriptions are editable and dates are not stable identities.
- **Manual assignment/unassignment** — rejected: this epic is traceability for generated transactions, not retroactive tagging.
- **Charge-only link** — rejected: payment and withdrawal sides must expose the same source.
- **Ledger filtering in this issue** — rejected: it is a distinct query/UI feature.
- **Per-bill sub-ledger** — rejected: Ward keeps one ledger and balance per account.

### Edge cases

- A skipped BillPayment has no transaction IDs and no bill link.
- A deleted charge leaves the payment and withdrawal links intact.
- Undo deletes the BillPayment and all still-existing generated transactions atomically.
- Transaction edits preserve source identity and nominal due date.
- Bill schedule edits, off-schedule history and archive state do not rewrite source IDs or nominal dates.
- Source deletion/cascade follows existing rules; no dangling or fabricated source is returned.
- A legacy, ordinary or foreign-owner transaction returns `bill: null` in the requesting context.
- Reconciliation and transfer state remain independent: a cleared/ticked or linked row can still carry `bill`.
- A provider charge keeps both `bill` and accountant-hand-off state.

### Backward compatibility

- Existing BillPayment keys and `bank_bill_payments` columns do not change.
- Existing transaction/ledger fields, amounts, balances and window pagination do not change.
- `bill` is additive and nullable. Existing clients ignore it; request DTOs keep rejecting unknown fields.
- `payment_generated`, `transfer`, `reconciliation` and `sent_to_accountant_at` keep their existing meaning and behavior.
- No cache route or proxy contract changes.
- No migration/backfill is needed because existing paid BillPayment rows already contain the three transaction references.

### Owning module and data flow

- The `bank` module owns the contract and implementation.
- The data source stays inside Bank: `BillPayment`, `Transaction`, `ProviderBill` and `Account`.
- No new module, Auth read, event, cross-module event or lazy-listener dependency is introduced.
- Ownership is inherited through `BillPayment.sourceAccountId -> bank_accounts`; no owner column is copied.
- #405 implements reads. #407 consumes the contract. #406 performs design only.

### Data sensitivity and ownership

- Personal context exposes the link only to the owner.
- Organization context exposes it to organization members under existing read access.
- Existing write-role enforcement remains unchanged.
- Global admins get no implicit organization access.
- Foreign, missing and malformed paths keep uniform 404 behavior where entity resolution applies; role mismatch stays uniform 403 after owner resolution.
- The projection contains only source id, source label/description and nominal due date. No account number, owner id or credential is included.

### Performance and memory

- Transaction detail uses one owner-scoped lookup joined to the source account and bill/debt source.
- Ledger uses one batched projection for a page, not one query per row.
- Existing FK-indexed payment, withdrawal and charge transaction-ID columns are the baseline; no additional index or migration is required unless implementation profiling proves it necessary.
- Ledger pagination remains at 50 rows and its window-function balance calculation remains unchanged.
- No process, dependency or significant in-memory state is added; the change fits the 512 MB free-tier model.

### Caching

- Transaction detail and ledger GET routes remain `user-scoped`.
- Bill/payment writes remain `never` and invalidate the existing owner cache prefix.
- No public route or Navi warm entry is added.
- The bill object does not alter cache keys or cache classes.

### Testing strategy

- Unit tests for all three source kinds and all payment/withdrawal/charge sides.
- MySQL integration tests for real joins, owner isolation and FK-index behavior.
- E2E tests for ordinary, opening, skipped, deleted-charge, undo, archive and off-schedule cases.
- Lifecycle tests for edit, reconciliation and linked-transfer behavior.
- Snapshot tests for detail/create/update/ledger compatibility and independent fields.
- Jasmine tests for markers, existing-route drill-down, stale sources and independent UI indicators.
- Run backend and frontend commands through `docker-compose` only.

### Specification files

- [Model and migration decision](https://github.com/darthjee/ward/blob/main/docs/agents/specs/per-transaction-bill-link/model.md)
- [Transaction and ledger API](https://github.com/darthjee/ward/blob/main/docs/agents/specs/per-transaction-bill-link/api.md)
- [Lifecycle](https://github.com/darthjee/ward/blob/main/docs/agents/specs/per-transaction-bill-link/lifecycle.md)
- [Ownership, security and caching](https://github.com/darthjee/ward/blob/main/docs/agents/specs/per-transaction-bill-link/security.md)
- [Test matrix](https://github.com/darthjee/ward/blob/main/docs/agents/specs/per-transaction-bill-link/testing.md)

### Sequencing

1. #406 merges this spec and moves it to `Ready`.
2. #405 implements the backend contract.
3. #407 implements frontend presentation after #405.
4. #408 folds the lasting decisions into permanent docs after implementation ships.

### Responsible agent

**architect**, with **backend** and **data-access** review. #405 is the backend implementation issue and #407 is the frontend implementation issue.

## Acceptance criteria

- [ ] The spec hub is indexed in `docs/agents/specs.md` with pipeline Status `Drafting` while enhancement is open.
- [ ] Every part has a decision, GitHub Reference section and Required tests section.
- [ ] The exact data model, API shape, lifecycle and migration result are explicit.
- [ ] Owner isolation, uniform 404/403 behavior and cache rules are explicit.
- [ ] Existing BillPayment keys, ledger/account semantics and independent transaction fields remain intact.
- [ ] Manual assignment and ledger filtering are explicitly outside scope.
- [ ] #405 and #407 can implement from one contract without inventing another interpretation.
