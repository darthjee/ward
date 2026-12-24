# Wire through response, ledger query, edit rules and the service

Thread the validated `counterparty` field through serialization (`transaction-response.ts`),
the raw ledger SQL (`ledger.query.ts`), the shared edit rules (`transaction-edit-rules.ts`) and
the service (`transaction.service.ts`), with exactly the same treatment as `description`/
`notes`: always present in the response (`null` when unset), editable on a cleared row, no
special-cased lock/untick logic, no interaction with transfer-pair mirroring.

## Files to Change

- `backend/src/bank/transactions/transaction-response.ts` —
  - `TransactionResponse` and `LedgerRowResponse`: add `counterparty: string | null;` next to
    `notes`.
  - `serializeTransaction()`: add `counterparty: transaction.counterparty,` next to `notes:
    transaction.notes,`.
  - `serializeLedger()`'s row mapper: add `counterparty: row.counterparty,` next to `notes:
    row.notes,`.
- `backend/src/bank/transactions/ledger.query.ts` —
  - `LedgerRow` interface: add `counterparty: string | null;` next to `notes`.
  - `RawLedgerRow` interface: add `counterparty: string | null;` next to `notes`.
  - `ledgerPageSql()`: add `ledger.counterparty` to the outer `SELECT` list (next to
    `ledger.notes`) and `t.counterparty` to the inner `SELECT` list (next to `t.notes`) — both
    lists currently name every selected column explicitly, so a missed one silently leaves the
    field `undefined` at runtime despite the TypeScript types claiming otherwise.
  - `page()`'s row mapper: add `counterparty: row.counterparty,` next to `notes: row.notes,`.
- `backend/src/bank/transactions/transaction-edit-rules.ts` —
  - `TransactionEdit` interface: add `counterparty?: string | null;` next to `notes`.
  - `applyEdit()`: add `counterparty: edit.counterparty` to the `definedFields({ ... })` call
    next to `notes: edit.notes` — no other change, since `counterparty` needs none of the
    amount/date lock or untick logic.
- `backend/src/bank/transactions/transaction.service.ts` —
  - `create()`: add `counterparty: dto.counterparty ?? null,` to the `transactionRepository.create({ ... })`
    call next to `notes: dto.notes ?? null,`.
  - `editOf()`: add `counterparty: dto.counterparty` to the returned object next to `notes:
    dto.notes`.
- `backend/tests/bank/transactions/transaction-response.spec.ts` — add `counterparty` (a sample
  non-null value, e.g. `'Jane Doe'`, and a `null` case) to the fixture `Transaction`/`LedgerRow`
  objects and to the expected `TransactionResponse`/`LedgerRowResponse`/ledger-row assertions,
  mirroring every existing `description`/`notes` assertion in the file (both `serializeTransaction`
  and `serializeLedger` describe blocks).
- `backend/tests/bank/transactions/transaction.service/transaction.service.write.spec.ts` — add
  `counterparty` to the create-DTO builder and assert it passes through on the saved entity and
  the response, both set and omitted (→ `null`), mirroring the existing `description`/`notes`
  assertions.
- `backend/tests/bank/transactions/transaction.service/transaction.service.update.spec.ts` — add
  a case updating `counterparty` on a cleared (reconciled) row and asserting it succeeds (unlike
  `amount`/`date`, which 409 `TRANSACTION_CLEARED` there), mirroring the existing
  `description`/`notes` cleared-row case.
- `backend/tests/bank/transactions/transactions.e2e-spec.ts` — add `counterparty` to a
  create/update request body and assert it in the JSON response (set, blank → `null`, omitted →
  `null`, over 255 chars → 400), mirroring the existing `description`/`notes` assertions.
- `backend/tests/bank/transactions/transactions.ledger.e2e-spec.ts` — add `counterparty` to the
  seeded transaction(s) and assert it appears on the corresponding ledger row, mirroring the
  existing `description`/`notes` assertions.
- `backend/tests/bank/transactions/transaction.service/transaction.service.linked-transfer.spec.ts`
  — **gotcha**: line 99's `expect(single).toHaveBeenCalledWith(PERSONAL, 1, 5, { amount: 1200n,
  date: undefined, description: undefined, notes: undefined })` asserts the exact shape
  `editOf()` builds via Jest's deep-equal `toHaveBeenCalledWith`; once `editOf()` adds
  `counterparty`, this call's actual argument gains a `counterparty: undefined` key and the
  assertion fails unless updated to include it. Grep this file (and this spec file only — a
  repo-wide grep already confirmed no other `toHaveBeenCalledWith` in `transactions`/`transfers`
  specs embeds the edit shape by exact object) for this line and add `counterparty: undefined`
  to the expected object.
