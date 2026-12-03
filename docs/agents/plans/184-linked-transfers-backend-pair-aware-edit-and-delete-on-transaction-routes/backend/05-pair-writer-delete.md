# Pair-aware delete

`DELETE` on either side removes both transactions and then the `bank_transfers` row, in one DB
transaction, or removes nothing. Unlinked deletes must gain no query.

## Detection in `TransactionWriter.delete`

- Add `transferId` to the select of the writer's existing row lock. Either extend the pick list
  of `ReconciliationQuery.lockTransactions` / `LockedTransaction`, or give the writer its own
  `#lockRow` select. The query count stays the same.
- After `#lockRow`, if `locked.transferId !== null`, throw a private sentinel
  (`LinkedRowDetected`) inside the transaction callback. That rolls the transaction back with
  nothing written and releases the single account lock. Catch the sentinel outside
  `manager.transaction` and call `TransferPairWriter.delete(owner, accountId, transactionId)`.
  The edited account was locked first and may have the higher id, so continuing under that lock
  would break the ascending-account rule. Restarting in a fresh transaction is required.
- Keep the sentinel out of `mapDeadlock`'s mapping: catch it before `mapDeadlock` sees it, or
  rethrow it untouched.
- Unlinked rows: no change. The order stays `#lockUpTo` (ACCOUNT_ARCHIVED), then `#lockRow`, then
  `TRANSACTION_CLEARED`, then the delete.

## `TransferPairWriter.delete(owner, accountId, transactionId)`

Runs inside `mapDeadlock(manager.transaction(...))`:

0. Unlocked pre-read of the addressed row, owner-scoped through `accountId`, and of its
   counterpart through `transfer_id`. A missing row, a null `transferId` (unlinked in the
   meantime) or a missing counterpart gives the uniform 404.
1. `lockPairAccounts`, ascending. Then the `carriesLedger` check and `assertNotArchived` on
   **both** accounts (`409 ACCOUNT_ARCHIVED`, so an archived counterpart blocks the whole
   delete).
2. No statement lock, as in the single-row path. Read the open statement of each account so
   `cleared` can be computed.
3. `lockTransfer`. If it returns `null`, answer 404.
4. Lock both rows `FOR UPDATE` in ascending id. Re-read them:
   - gone → 404;
   - `transferId` changed → `CONCURRENT_UPDATE`.
5. If the edited row is cleared, throw `transactionCleared()`. Otherwise, if the counterpart is
   cleared, throw `transferCounterpartCleared()`. Open-ticked sides are allowed, and their ticks
   go with the rows.
6. Delete both transactions (`delete({ id: In([a, b]) })`), **then** the `Transfer` row. The FK
   is `ON DELETE RESTRICT`, so the order is mandatory. This mirrors `BillPaymentWriter.remove`.
7. No event. The controller's existing `InvalidatesOwner()` covers both ledgers.

## Roles

There is no change. `DELETE` stays `@MinOrgRole(OrgRole.ADMIN)` on the controller. Add tests
showing that a `user` delete of a linked row answers 403 and an `admin` delete succeeds.

## Unit specs

- Delete from either side removes both rows and the transfer row (check the call order in the
  writer spec).
- The edited side cleared, the counterpart cleared, and both cleared each give the right code.
- An archived counterpart gives `ACCOUNT_ARCHIVED`, and nothing is deleted.
- Open-ticked sides delete fine.
- A missing transfer row gives 404.
- Unlinked delete regression: the same lock calls and the same query count as before, with no
  pair-writer call.
- Sentinel path: the first transaction writes nothing, and the pair writer is called once.

## Files to Change

- `backend/src/bank/transaction.writer.ts` — select `transferId` in the row lock, add the sentinel
  and the delegation to `TransferPairWriter.delete`, and inject `TransferPairWriter`.
- `backend/src/bank/reconciliation.query.ts` — only if `lockTransactions` is the place that gains
  `transferId` in its select and pick type. Check the other callers stay unaffected.
- `backend/src/bank/tests/support/in-memory-reconciliation.query.ts` — return `transferId` from
  the in-memory `lockTransactions` if its shape changes.
- `backend/src/bank/transfer-pair.writer.ts` — add `delete`.
- `backend/src/bank/tests/transfer-pair.writer.spec.ts` — delete cases.
- `backend/src/bank/tests/transaction.writer.spec.ts` — the sentinel/delegation and unlinked
  regression cases.
- `backend/src/bank/tests/transaction.service.spec.ts` — delete cases through the service,
  including roles.
