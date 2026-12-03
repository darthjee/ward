# Pair lock helpers

Add the lock primitives for the pair path next to `lockTransferAccounts`. Leave
`lockTransferAccounts` (#183, share locks) unchanged.

- `lockPairAccounts(manager, owner, accountIds: [number, number]): Promise<Map<number, Account>>`
  - Sort the ids ascending, then call the existing `lockAccount` (owner-scoped,
    `pessimistic_write`) for each, in that order. `lockAccount` already throws the uniform 404
    for a missing or foreign account.
  - Return a map keyed by id. Shape it like `lockPaymentAccounts` in
    `bill-payment-undo-locks.ts`.
  - Never lock edited-first.
- `lockTransfer(manager, transferId: number): Promise<Transfer | null>`
  - `manager.getRepository(Transfer).findOne({ where: { id: transferId }, lock: { mode: 'pessimistic_write' } })`.
  - Copies the `#lockProviderBill` pattern in `bill-payment.writer.ts`. The caller maps `null`
    to the uniform 404.
- Optionally add `lockPairRows(manager, rows: {id, accountId}[])`. It calls
  `ReconciliationQuery.lockTransactions(manager, accountId, [id])` once per row in ascending
  transaction id, because `lockTransactions` is account-scoped.
- Extend `transfer-locks.spec.ts` to cover:
  - ascending order whatever the input order;
  - `pessimistic_write` mode;
  - the null result of `lockTransfer` when the row is missing;
  - the order of the per-row lock calls, using the recorded ids of the in-memory
    `lockTransactions`.

## Files to Change

- `backend/src/bank/transfer-locks.ts` — add `lockPairAccounts`, `lockTransfer` and the optional
  `lockPairRows`.
- `backend/src/bank/tests/transfer-locks.spec.ts` — new cases.
