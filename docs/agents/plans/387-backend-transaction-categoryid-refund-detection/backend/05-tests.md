# Tests

Update the support code first:

- `bank-seed.ts` `insertCategory` hardcodes `'expense'`: add a `kind` parameter.
- The in-memory ledger and accountant fakes need the category id and kind.
- The unit setup's `manager.getRepository` needs a `Category` branch.
- The new `TransactionService` dependency affects the setups and integration specs that build it.

Known assertions that change: `handOffMark(provider, 1n, SENT_AT)` in `transaction-response.spec.ts`
(a marked row now shows the mark), exact response shapes (`category_id`) and `RAW_ROW` in
`ledger.query.spec.ts`.

Cases:

- Preview: charge always included; positive with no or an income category excluded; with an
  expense category included, positive; archived category.
- Marking: refund marked and unmarked; payment rejected; marked row unmarked after a `kind` change.
- Assignment: set, clear, omit; unknown, foreign, cross-context and archived ids give 422; resend
  of the current archived category; category deleted before the write; cleared row;
  payment-generated row; transfer row not mirrored; linked rows keep the right mark presence.
- Mark clearing: sign flip both ways, category change, unchanged resend keeps the mark.
- MySQL integration specs for the changed preview, resolve and ledger SQL.

## Files to Change
- `backend/tests/support/database/integration/bank-seed.ts` — category `kind`
- `backend/tests/support/bank/in-memory/in-memory-ledger.query.ts` — new fields
- `backend/tests/support/bank/in-memory/in-memory-accountant-charges.query.ts` — refund predicate
- `backend/tests/support/bank/transactions/transaction-service-setup.ts` — new dependency
- `backend/tests/support/bank/transfers/build-transfer-pair.ts` — new dependency
- `backend/tests/bank/transactions/` — DTO, response, service, writer, e2e, ledger specs
- `backend/tests/bank/accountant/` — service, e2e, query and integration specs
- `backend/tests/bank/transfers/`, `backend/tests/bank/transfer-links/`, `backend/tests/bank/bills/` — affected specs
