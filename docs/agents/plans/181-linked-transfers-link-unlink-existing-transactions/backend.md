# Backend Plan: Linked transfers: link / unlink existing transactions

Main plan: [plan.md](plan.md)

## Shared contracts

Produces the two routes and the error table defined in [plan.md § Shared contracts](plan.md#shared-contracts):

- `POST <base>/accounts/:accountId/transactions/:transactionId/transfer.json`, body
  `{ counterpart_transaction_id: int ≥ 1 }`, `201 { transfer: { id, source, destination } }` (reuse
  #183's transfer serializer), `@MinOrgRole(OrgRole.USER)`, `@CachePolicy(CacheClass.Never)`.
- `DELETE` same path, `204`, same role / cache class.
- New codes: `TRANSACTION_NOT_FOUND` (422), `TRANSFER_AMOUNT_MISMATCH` (422),
  `TRANSACTION_NOT_LINKABLE` (409, with `error.reason` and `error.side`), `TRANSACTION_NOT_LINKED` (409).
  Reused: `TRANSFER_SAME_ACCOUNT` (#183), `CURRENCY_MISMATCH`, `ACCOUNT_ARCHIVED`, `CONCURRENT_UPDATE`.

Relies on #183 (TransferService, transfer serializer, destination resolver, `TRANSFER_SAME_ACCOUNT`)
and #184 (bank_transfers `FOR UPDATE` lock and lock order) being merged.

## Steps

- [01 — Error codes and conflict factories](backend/01-error-codes.md)
- [02 — Link DTO and counterpart resolver](backend/02-dto-and-counterpart-resolver.md)
- [03 — Transfer link writer (link and unlink)](backend/03-transfer-link-writer.md)
- [04 — Service, controller and module wiring](backend/04-controller-and-wiring.md)
- [05 — E2E and integration specs](backend/05-e2e-and-integration-specs.md)

## CI Checks

- `backend`: `docker-compose run --rm ward_tests yarn coverage` (CI job: `backend_tests`)
- `backend`: `docker-compose run --rm ward_tests yarn test:integration` (CI job: `backend_integration`)
- `backend`: `docker-compose run --rm ward_tests yarn lint` (CI job: `backend_checks`)
- `backend`: `docker-compose run --rm ward_tests yarn typecheck` (CI job: `backend_typecheck`)
- `backend`: `docker-compose run --rm ward_tests yarn build` (CI job: `backend_build`)

## Notes

- Stop and report if #183 or #184 is not merged; do not re-implement their pieces here.
- Lock order must match #184's writer to avoid deadlocks. Recommended for link: path account
  (pessimistic_write, via `lockAccount`) → counterpart account (pessimistic_read, resolver) →
  both transaction rows `FOR UPDATE` ascending id → insert `bank_transfers`. For unlink: path account
  (no archived check) → path transaction `FOR UPDATE` → `bank_transfers` row `FOR UPDATE` →
  both transaction rows. Reconcile with #184's actual order before coding and document the final
  order in the writer's docblock.
- `payment_generated` is not a column: use `PaymentGeneratedQuery.isPaymentGenerated(owner, txId)`
  per side. If #180 has landed and changed how bill payments are modelled, keep unlink of a
  bill-payment group returning `TRANSACTION_NOT_LINKABLE` / `payment_generated`.
- The path-account `provider_expense` → 404 check must be explicit (`PROVIDER_EXPENSE_TYPE`);
  `carriesLedger` is true for that type.
- Never log request bodies. `transfer_id` stays rejected in transaction bodies.
