# Responses and call sites

`bill` is always present (object or `null`) on transaction responses and ledger rows, never on
`opening`. Update `transaction-response.spec.ts`, the service and the writer specs first.

- `serializeTransaction` gains a last optional `bill = null`, so create, `transfers.json` and the
  transfer-link route (`transfer.writer.ts`, `transfer-link.writer.ts`) answer `null` unchanged.
- `serializeLedger` gains a last optional `bills` map by transaction id (missing means `null`).
- `TransactionService.ledger`: after the page is read, call `links` once with the ids of the
  `paymentGenerated` rows. `LedgerQuery` and its window SQL do not change.
- PATCH has two paths, both needing the link: `TransactionWriter.update` (unlinked rows and
  charges) and `TransferPairWriter` `#write` (bill-payment pairs). Call it with the transaction's
  `manager`, only when `paymentGenerated`. It is a non-locking read; lock order and checks do not
  change.
- `transfer-pair.writer.ts` is at 295 of the 300 line limit. Move the shared response assembly of
  both writers (statement, counterpart, bill link, `serializeTransaction`) into one helper in a
  new file, instead of adding lines to it.
- Both writers take `BillLinkQuery` in their constructor: update the test builders and the
  integration specs that construct them.

## Files to Change

- `backend/src/bank/transactions/transaction-response.ts`
- `backend/src/bank/transactions/transaction.service.ts`
- `backend/src/bank/transactions/transaction.writer.ts`
- `backend/src/bank/transfers/transfer-pair.writer.ts`
- `backend/src/bank/transactions/saved-transaction-response.ts` (new helper)
- `backend/tests/bank/transactions/transaction-response.spec.ts`
- `backend/tests/bank/transactions/transaction.writer.spec.ts`
- `backend/tests/bank/transactions/transaction.service/*.spec.ts` (ledger, update, write)
- `backend/tests/bank/transfers/transfer.writer.spec.ts`, `transfer-pair.writer/`,
  `transfer-links/transfer-link.writer/` (key sets)
- `backend/tests/support/bank/transactions/build-transaction-writers.ts`,
  `transaction-service-setup.ts`, `backend/tests/support/bank/transfers/build-transfer-pair.ts`
- `backend/tests/bank/transfers/transfer-pair.integration-spec.ts`,
  `backend/tests/bank/transfer-links/transfer-links.integration-spec.ts`
