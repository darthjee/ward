# Transfer writer split

Expose the row writes of `TransferWriter` as a public `writePair(manager, accounts, input)` running
on the caller's `EntityManager`, and widen `lockTransferAccounts` to take an `OwnerScope` (no
role). `create` keeps its lock checks, errors and response, calling both inside its own
transaction. The sweep does not reuse `create`'s checks: it applies `blockedReason` to what the
lock helper read. Existing transfer specs must pass unchanged.

Relies on: [transfer writer](../../../specs/recurring-transfers/execution.md#transfer-writer),
[generated pairs](../../../specs/recurring-transfers/lifecycle.md#generated-pairs).

## Files to Change

- `backend/src/bank/transfers/transfer.writer.ts`
- `backend/src/bank/transfers/transfer-locks.ts`
- `backend/tests/bank/transfers/transfer.writer.spec.ts` (cover `writePair`)
