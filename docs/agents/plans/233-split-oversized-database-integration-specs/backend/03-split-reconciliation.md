# Split reconciliation

1. **`support/reconciliation-seed.ts`**: move the repository-based helpers out of the describe,
   taking the repositories (or the `DataSource`) as arguments instead of closing over `let`s:
   `insertAccount(accounts, fields: Partial<Account> = {})`,
   `insertTransaction(transactions, accountId, date, amount, reconciliationId = null)`,
   `insertReconciliation(reconciliations, accountId, statementDate, reconciledAt = null, statementBalance = 0n)`,
   `finish(reconciliations, ...)`, `undo(reconciliations, ...)`. Keep defaults and behavior identical.
   Optionally a small `reconciliationRepos(ds)` returning the three repositories to avoid repeating
   `ds.getRepository(...)`. JSDoc per lint rules (~70 lines).
2. **New specs**, both keeping top-level `describe('reconciliation SQL (MySQL)')`, calling
   `useMigratedDataSource()` and then registering their own `beforeAll` for the repo/query wiring
   they need (registered after the helper call):

   | New file | Nested describes | it |
   | --- | --- | --- |
   | `reconciliation.balances.integration-spec.ts` | `clearedBalance`, `tickedSum`, `ledger reconciliation` (needs `ALICE` and `LedgerQuery`), `lastReconciledDate` | 12 |
   | `reconciliation.query.integration-spec.ts` | `ReconciliationQuery` (all sub-describes, with its local `linkOf`) | 13 |

   Only wire what each file uses (`AccountBalancesQuery`/`LedgerQuery` in balances,
   `ReconciliationQuery` in query) — lint will flag unused imports.
3. Delete `reconciliation.integration-spec.ts` and update the comment in
   `backend/src/bank/tests/support/in-memory-reconciliation.query.ts` (line ~14) to point at
   `reconciliation.query.integration-spec.ts` (comment-only change).

## Files to Change
- `backend/src/database/tests/integration/support/reconciliation-seed.ts` — new
- `backend/src/database/tests/integration/reconciliation.balances.integration-spec.ts` — new
- `backend/src/database/tests/integration/reconciliation.query.integration-spec.ts` — new
- `backend/src/database/tests/integration/reconciliation.integration-spec.ts` — delete
- `backend/src/bank/tests/support/in-memory-reconciliation.query.ts` — update the file-name reference in a comment
