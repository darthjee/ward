# `transfer` field on ledger rows and transaction responses
Emit `transfer: null | { id, counterpart: {...} }` on **every** ledger row and on every transaction create and PATCH response, including `provider_expense` ledgers. The field is never absent.

- **`transaction-response.ts`:** add `transfer: TransferResponse | null` to `TransactionResponse` and `LedgerRowResponse`.
  - `serializeTransaction` gains a `transfer` argument (default `null`).
  - `serializeLedger` takes the counterpart map and looks each row up by id (missing → `null`).
  - Never emit a raw `transfer_id` / `transferId`.
- **Ledger:** add `t.transfer_id` to the `ledgerPageSql()` SELECT and to `RawLedgerRow` / `LedgerRow`. Update the in-memory ledger fake to match.
  - `TransactionService.ledger()` calls `TransferCounterpartQuery.counterparts(owner, rows)` once per page and passes the map to `serializeLedger`.
  - The running balance and balances are unchanged.
- **Plain create:** `TransactionService.create()` passes `transfer: null` and runs no query.
- **PATCH:** inject `TransferCounterpartQuery` into `TransactionWriter`. `update()` resolves the saved row's counterpart through the same batched call (a batch of one, using the transactional manager) and passes it to `serializeTransaction`.
- **Spec:** in `transaction-response.spec.ts`, replace "never leaks the transfer link". The new tests assert:
  - `transfer: null` for unlinked rows, still with no `transfer_id` / `transferId`;
  - the counterpart shape for linked rows;
  - `cleared` and `account_archived`;
  - no account number;
  - the orphan leg → `null`.
- **Other unit specs:** update `transaction.service.spec.ts` and `transaction.writer.spec.ts` for the new collaborator, and add "the PATCH response of a linked row carries its counterpart".

## Files to Change
- `backend/src/bank/transaction-response.ts` — `transfer` field on both response types, and the serializer arguments.
- `backend/src/bank/ledger.query.ts` — select `transfer_id`, and extend the row types.
- `backend/src/bank/tests/support/in-memory-ledger.query.ts` — carry `transferId`.
- `backend/src/bank/transaction.service.ts` — batched lookup in `ledger()`, and `null` in `create()`.
- `backend/src/bank/transaction.writer.ts` — inject the query, and resolve the counterpart in `update()`.
- `backend/src/bank/tests/transaction-response.spec.ts` — replace the transfer-link test.
- `backend/src/bank/tests/transaction.service.spec.ts`, `backend/src/bank/tests/transaction.writer.spec.ts` — new collaborator and linked-row cases.
