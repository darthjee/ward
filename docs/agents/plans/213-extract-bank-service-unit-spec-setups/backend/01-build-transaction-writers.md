# Extract buildTransactionWriters
Create `backend/src/bank/tests/support/build-transaction-writers.ts`, so the `TransferPairWriter` + `TransactionWriter` argument list is defined in one place.

```ts
export interface WriterCollaborators {
  paymentGenerated: unknown;
  reconciliationQuery: unknown;
  registry: unknown;
  counterpartQuery: unknown;
}
export function buildTransactionWriters(
  transactionRepository: unknown,
  collaborators: WriterCollaborators,
): { writer: TransactionWriter; pairWriter: TransferPairWriter }
```

- **Construction:** build `pairWriter` with `(transactionRepository, paymentGenerated, reconciliationQuery, registry, counterpartQuery)`. Then build `writer` with the same five arguments plus `pairWriter`. Cast to `never` internally.
- **Imports and docs:** add JSDoc, and use `.js` extensions on relative imports.
- **Callers:** use the builder in `support/build-transfer-pair.ts`, replacing the `collaborators` tuple and spread, and in `transaction.writer.spec.ts`, passing `{ manager } as never` as the repository.
- **Spy order:** callers that `jest.spyOn` collaborators must still create the spies before calling the builder, exactly as today.
- **Third caller:** `transaction.service.spec.ts` switches to the builder in step 04, when its setup moves.

Run `yarn test` on the touched specs, plus the specs that use `buildTransferPair`, to confirm they are still green.

## Files to Change
- `backend/src/bank/tests/support/build-transaction-writers.ts` — new builder
- `backend/src/bank/tests/support/build-transfer-pair.ts` — use the builder
- `backend/src/bank/tests/transaction.writer.spec.ts` — use the builder
