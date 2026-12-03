# Backend Plan: Linked transfers: backend pair-aware edit and delete on transaction routes

Main plan: [plan.md](plan.md)

## Overview

Make `TransactionService.update` / `delete` and `TransactionWriter` pair-aware for rows with a
non-null `transferId`, without new routes. Add the new error codes, the pair lock helpers and a
sibling `TransferPairWriter`. `transaction.writer.ts` is already at 224 of 300 lines, so the pair
logic cannot go inline there. Then cover the behaviour with unit, e2e and integration specs.

## Context

- #182 added `bank_transfers` (entity `Transfer`: `id`, `createdAt`, `updatedAt`) and
  `bank_transactions.transfer_id` (`Transaction.transferId`, indexed, FK `ON DELETE RESTRICT`).
- #183 added:
  - the create route;
  - `TransferCounterpartQuery`;
  - the `transfer` response field, already filled by `TransactionWriter.update`;
  - `lockTransferAccounts` (share locks, not reused here).
- The merged frontend (#185, #186) consumes this contract:
  - `409 TRANSFER_COUNTERPART_CLEARED`;
  - `400 TRANSFER_DIRECTION_FIXED`, whose message must contain "direction";
  - delete-either-side-deletes-both;
  - an unchanged `transfer` shape.
- `transaction-response.ts` must not be touched.

### Current code (findings from exploration)

- `TransactionService.update` (`backend/src/bank/transaction.service.ts` l.127-145):
  - `#ledgerAccount`, then `#findTransaction` (an unlocked read, result currently discarded);
  - then `parseAmountInput(..., { nonZero: true })`, whose zero case answers `400 BAD_REQUEST`
    "amount must not be zero";
  - then `writer.update`.
- `TransactionService.delete` (l.156-159) does `#ledgerAccount`, then `writer.delete`. It has no
  row pre-read.
- `TransactionWriter.update` (l.76-104) runs inside `mapDeadlock(manager.transaction(...))`:
  1. `#lockUpTo`: `lockAccount` FOR UPDATE, then `assertNotArchived`, then the open statement,
     then `lockStatement` when `date` is being edited.
  2. `#lockRow`: `ReconciliationQuery.lockTransactions`, account-scoped and selecting only
     `id, date, amount, reconciliationId`.
  3. A full re-read of the row.
  4. `assertMayEdit` (403 for a payment-generated row).
  5. `assertEditAllowed` (`TRANSACTION_CLEARED`).
  6. `applyEdit`, then untick-on-date-move.
  7. Save, then `counterpartQuery.counterparts`, then serialize.
- `TransactionWriter.delete` (l.115-126) does `#lockUpTo`, then `#lockRow`, then
  `cleared` → `transactionCleared()`, then deletes. The admin role is enforced by
  `@MinOrgRole(OrgRole.ADMIN)` on the controller.
- `lockAccount`, `lockStatement` and `assertNotArchived` are in `reconciliation-guards.ts`.
- `bill-payment-undo-locks.ts` `lockPaymentAccounts` is the model for the ascending-id
  `Map<number, Account>` lock. `bill-payment.writer.ts` `#lockProviderBill` is the model for a
  per-record `FOR UPDATE`.
- `mapDeadlock` and `transactionCleared` are in `reconciliation-conflicts.ts`. `accountArchived`
  is in `account-conflicts.ts`.
- `ErrorCodes` is in `backend/src/core/error-codes.ts`.

## Steps

- [01 — Error codes and transfer conflict factories](backend/01-error-codes-and-conflicts.md)
- [02 — Pair lock helpers](backend/02-pair-lock-helpers.md)
- [03 — Linked-row amount rules in the service](backend/03-service-linked-amount-rules.md)
- [04 — Pair-aware update in TransferPairWriter](backend/04-pair-writer-update.md)
- [05 — Pair-aware delete](backend/05-pair-writer-delete.md)
- [06 — e2e transfer-locks spec](backend/06-e2e-transfer-locks.md)
- [07 — Integration concurrency spec](backend/07-integration-concurrency.md)

## CI Checks

- `backend`: `docker-compose run --rm ward_tests yarn coverage` (CI job: `backend_tests`)
- `backend`: `docker-compose run --rm ward_tests yarn test:integration` (CI job:
  `backend_integration`)
- `backend`: `docker-compose run --rm ward_tests yarn lint` (CI job: `backend_checks`). Fix with
  `yarn lint_fix`.
- `backend`: `docker-compose run --rm --no-deps ward_tests yarn typecheck` (CI job:
  `backend_typecheck`)
- `backend`: `docker-compose run --rm --no-deps ward_tests yarn build` (CI job: `backend_build`)

## Notes

- **Unlinked path is a hard constraint.**
  - `update`: `#findTransaction` already runs today, so branching on its `transferId` adds no
    query.
  - `delete`: do not add a service pre-read. Detection happens inside the writer's existing row
    lock (step 05).
- **Zero amount.** The generic zero check (code `BAD_REQUEST`) stays for unlinked rows. Linked
  rows must take the explicit `VALIDATION_FAILED` "amount of a transfer must not be zero" path
  instead. The filter only emits `VALIDATION_FAILED` for array messages or an explicit `code`, so
  the factory must set the code.
- **Check order** is load-bearing:
  `404 → 400 (DTO → zero → sign) → ACCOUNT_ARCHIVED → 403 → TRANSACTION_CLEARED → TRANSFER_COUNTERPART_CLEARED`.
- **Message texts** are fixed static strings:
  - `TRANSFER_COUNTERPART_CLEARED`: "The other side of this transfer is cleared — undo its
    statement first."
  - `TRANSFER_DIRECTION_FIXED`: "A transfer's direction cannot be changed."
- The in-memory test repos do not enforce the FK RESTRICT. The delete-order assertion (both
  transactions before the transfer row) needs the integration spec against real MySQL.
- `PayingAccountResolver` is not reused. It filters out archived accounts and takes share locks,
  but the pair path must see archived accounts in order to answer `409 ACCOUNT_ARCHIVED`.
- `CONCURRENT_UPDATE` on a changed `transfer_id` is not reachable until #181. Keep the check
  anyway and unit-test it by stubbing the re-read.
