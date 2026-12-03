# TransferWriter, TransferService and lazy wiring
Implement the all-or-nothing write and the service that enforces the check order, then wire both into the lazy `BankModule`.

**`TransferService.create(owner, sourceId, dto)`**, in check order 404 → 400 → 422 → 409:
1. **404:** `accounts.findOwned(owner, sourceId)` (uniform 404). Its type must be `regular`, `debt` or `investment`, else `ownerNotFound()`. This explicit check is required because `provider_expense` has `carriesLedger = true`.
2. **400:** parse the body against the source currency (step 01).
3. **422:**
   - destination id equals the source id → `transferSameAccount()`;
   - destination unknown, of another owner, `provider_expense` or archived → `ACCOUNT_NOT_FOUND`, via the resolver (step 02);
   - currency mismatch → `CURRENCY_MISMATCH`.
4. **409:** source archived → `accountArchived()`.
5. Delegate to `TransferWriter.create`.

**`TransferWriter.create(owner, source, destination, input)`** (mirror `BillPaymentWriter` / `TransactionWriter`):
- Wrapped in `mapDeadlock(() => manager.transaction(async (m) => …))`, so a deadlock or lock-wait timeout answers 409 `CONCURRENT_UPDATE`.
- Inside the transaction:
  1. Lock both accounts in ascending id order, using the step 02 helper.
  2. Re-check the archived rules under the locks: source → 409, destination → 422.
  3. Save the `Transfer` row.
  4. Save the source transaction: `amount = -X`, `transferId`, description = the given text or "Transfer to …", `notes`, `date`.
  5. Save the destination transaction: `+X`, with "Transfer from …" as the default description.
- Return `{ transfer: { id, source: serializeTransaction(...), destination: serializeTransaction(...) } }`.
- Each side's `transfer` field carries its counterpart, built from the rows just written:
  - `cleared: false`, since new rows have no reconciliation;
  - `account_archived: false`;
  - `account_type` is the other account's type.
- Linked rows stay `payment_generated: false`.

**Lazy wiring:**
- Register `TransferService`, `TransferWriter`, `TransferDestinationResolver` (and the counterpart query from step 05) in `BankModule` `providers`.
- Export `TransferService` from `BankModule` and re-export it at the top of `bank.module.ts`.
- Add `transfers: TransferService` to `BankServices` and to `BankModuleLoader.services()`.

Unit specs:
- Writer:
  - both rows and the transfer are created, with the right signs;
  - default and explicit descriptions, including blank → default and long-name truncation;
  - notes on both sides;
  - all-or-nothing: a failing second save leaves nothing behind (fake manager with rollback, or assert that it rethrows inside the transaction);
  - ascending lock order;
  - a deadlock → `CONCURRENT_UPDATE`;
  - archived re-checks under the lock.
- Service: the check order, and a `provider_expense` source → 404.
- Loader spec: add `transfers` to the `byToken` map.

## Files to Change
- `backend/src/bank/transfer.service.ts` — new service: check order and type gate.
- `backend/src/bank/transfer.writer.ts` — new locked, all-or-nothing writer.
- `backend/src/bank/bank.module.ts` — providers, exports and top-level re-export.
- `backend/src/bank/bank-module.loader.ts` — add `transfers` to `BankServices` and `services()`.
- `backend/src/bank/tests/transfer.service.spec.ts`, `backend/src/bank/tests/transfer.writer.spec.ts` — new specs.
- `backend/src/bank/tests/bank-module.loader.spec.ts` — add `transfers`.
