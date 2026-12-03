# Backend Plan: Linked transfers — backend transfer create route and `transfer` response field

Main plan: [plan.md](plan.md)

## Overview
Backend-only work. It adds a resident `TransfersController` that delegates to a new lazy `TransferService` + `TransferWriter` in `BankModule`, a destination-account resolver, and a batched counterpart lookup. That lookup feeds the new `transfer` field on ledger rows and on the transaction create and PATCH responses. No migration is needed: `bank_transfers` and `bank_transactions.transfer_id` came from #182.

## Context
- Issue spec (route, rules, check order 404 → 400 → 422 → 409, locks, `transfer` field shape, testing list): see the issue file linked from [plan.md](plan.md).
- Frontend consumers already expect exactly these names: `TransfersClient`, `TransferFormController`, and `transferRow.js` (`frontend/assets/js/components/resources/bank/common/transfers/controllers/transferRow.js`).
  - Request body: `destination_account_id`, `amount`, `date`, `description`, `notes`.
  - Response: `201 { transfer: { id, source, destination } }`, where source and destination are serialized transactions.
  - Counterpart fields: `transaction_id`, `account_id`, `account_name`, `account_type`, `account_archived`, `cleared`.
  - Error codes: `TRANSFER_SAME_ACCOUNT` (new), `ACCOUNT_NOT_FOUND`, `CURRENCY_MISMATCH`, `ACCOUNT_ARCHIVED`, `CONCURRENT_UPDATE`.
- Patterns to mirror (paths are under `backend/src/`):
  - Thin controller: `bank/transactions.controller.ts`.
  - Lazy wiring: `bank/bank-routes.module.ts`, `bank/bank.module.ts`, `bank/bank-module.loader.ts`.
  - Destination resolver: `bank/paying-account.resolver.ts`.
  - Two-leg locked writer: `bank/bill-payment.writer.ts` and `bank/transaction.writer.ts`.
  - Deadlock mapping: `mapDeadlock` in `bank/reconciliation-conflicts.ts`.
  - Raw-SQL query class plus in-memory fake: `bank/payment-generated.query.ts` and `bank/ledger.query.ts`.

## Steps

- [01 — Error code, DTO and body parsing](backend/01-error-code-dto-and-body.md)
- [02 — Destination resolver, account locks and default descriptions](backend/02-resolver-locks-descriptions.md)
- [03 — TransferWriter, TransferService and lazy wiring](backend/03-writer-service-wiring.md)
- [04 — TransfersController and route registration](backend/04-controller.md)
- [05 — Batched transfer counterpart query](backend/05-counterpart-query.md)
- [06 — `transfer` field on ledger rows and transaction responses](backend/06-transfer-response-field.md)
- [07 — e2e coverage](backend/07-e2e.md)

## CI Checks
- `backend`: `docker-compose run --rm ward_tests yarn coverage` (CI job: `backend_tests`)
- `backend`: `docker-compose run --rm ward_tests yarn lint` (CI job: `backend_checks`)
- `backend`: `docker-compose run --rm ward_tests yarn typecheck` (CI job: `backend_typecheck`)
- `backend`: `docker-compose run --rm ward_tests yarn build` (CI job: `backend_build`)
- `backend`: `docker-compose run --rm ward_tests yarn test:integration` (CI job: `backend_integration`; needs `ward_mysql`)

## Notes
- **Source `provider_expense` must 404.** Every account-type handler has `carriesLedger = true` (including `provider-expense-account.handler.ts`), so `TransactionService#ledgerAccount` would let a `provider_expense` source through. `TransferService` needs an explicit allowed-types check (`regular` / `debt` / `investment`), with anything else going to `ownerNotFound()`.
- **No "positive" amount flag exists.** `ParseAmountOptions` only has `nonZero`, so add a manual `amount <= 0n` → 400 after `parseAmountInput`, as `bank/payment-body.ts` does.
- **No owner-scoped `pessimistic_read` multi-account lock helper exists.** `lockAccount` and `lockPaymentAccounts` both use `pessimistic_write`. Step 02 adds one.
- **The in-memory e2e manager has no rollback,** and `repo.locks` records lock modes only, not ids. Two things therefore have to be proven in writer unit tests with a fake manager (and, optionally, in a MySQL integration spec), not in e2e:
  - all-or-nothing writes;
  - ascending-id lock order.
- Existing e2e `toEqual` assertions on transaction and ledger bodies will need `transfer: null`.
- The `transaction-response.spec.ts` test "never leaks the transfer link" is replaced, as the issue specifies.
- **Rollout:** #183 and #184 (pair-aware PATCH / DELETE) must ship in the same release. #183 adds no interim guard.
- **Docs:** route and module docs (`docs/agents/backend/routes/bank.md`, `docs/agents/modules/bank/transactions.md`, `reconciliation.md`) are #187's scope.
- **Reviews after implementation:**
  - `security` and `data-access`: new endpoint, user input, and a new response field that exposes the counterpart account's name and type but not its number, balance or currency.
  - `cache`: read-only check of `@CachePolicy(CacheClass.Never)` on the new route.
