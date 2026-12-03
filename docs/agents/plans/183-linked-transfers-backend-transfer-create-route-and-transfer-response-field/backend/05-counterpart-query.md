# Batched transfer counterpart query
Add a fakeable raw-SQL query class, `TransferCounterpartQuery`, in the style of `PaymentGeneratedQuery` / `LedgerQuery`. It resolves the counterparts for a set of rows in **one** query. It is **not** a join inside the ledger SQL, because the running-balance window function must still run over the whole ledger before the `LIMIT`.

- **API:** `counterparts(owner, rows: { id: number; transferId: number | null }[], manager?) → Map<transactionId, TransferResponse | null>`.
  - Collect the distinct non-null `transferId`s. If there are none, return without querying, so the plain create stays at no query.
  - Query `bank_transactions t` with `t.transfer_id IN (...)`, joined to `bank_accounts a ON a.id = t.account_id` (owner-scoped with `ownerSqlWhere(owner, 'a')`) and `LEFT JOIN bank_reconciliations r ON r.id = t.reconciliation_id AND r.account_id = t.account_id`.
  - Select: `t.id, t.transfer_id, t.account_id, a.name, a.type, a.archived_at, r.reconciled_at`.
- **Mapping:** for each input row, the counterpart is the other row with the same `transfer_id` and a different id. The result is:

  ```
  { id: transferId, counterpart: { transaction_id, account_id, account_name, account_type,
    account_archived: archived_at !== null, cleared: reconciled_at !== null } }
  ```

- **Orphan leg:** a `transfer_id` with no other row maps to `null`.
- **Exposed fields:** no account number, balance or currency is selected or exposed.
- **Fake:** add an in-memory twin in `bank/tests/support/` that is built on the in-memory repos and supports owner scoping and reconciliation status. Register it for the `jest.mock(...)` lines used by the e2e specs.
- **Integration spec:** add a MySQL integration spec covering a linked pair, an orphan leg, cleared versus open versus no reconciliation, an archived counterpart, and owner scoping. Mirror `payment-generated.integration-spec.ts`.

## Files to Change
- `backend/src/bank/transfer-counterpart.query.ts` — new query class plus the `TransferResponse` type (or put the type in `transaction-response.ts`).
- `backend/src/bank/tests/support/in-memory-transfer-counterpart.query.ts` — new in-memory fake.
- `backend/src/bank/tests/transfer-counterpart.query.spec.ts` — unit spec for the mapping and orphan handling.
- `backend/src/database/tests/integration/transfer-counterpart.integration-spec.ts` — new MySQL integration spec.
- `backend/src/bank/bank.module.ts` — provide the query.
