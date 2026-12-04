# Add support files

Create the two support modules described in the issue's *Semantics* (points 4–5) and *Wrapper signatures* sections.

`support/bill-payments.fixtures.ts`:

- **Domain builders:** `regular`, `debt`, `provider`, `createBill`, `addRecurring`.
- **Body builder:** `paid`, which takes no `app`.
- **Path builders:** `occurrencePath`, `billPaymentPath`, `perBillPath`. These take no `app`.
- **Request wrappers:** `pay`, `undo`, `payBill`, `undoBill`, `history`, `archive`, `unarchive`, `calendarRow`.
- **Constants:** `ACCOUNT_NOT_FOUND`, `uniqueName`. Copy them from module scope. `uniqueName` in `reconciliation-e2e.ts` is not exported, and that file must not change.
- **Re-exports:** `export type { Body }` and `export { CONTEXTS }` from `./reconciliation-e2e.js`.

How to build them:

- Copy each body from lines 42–105 of the original file (and `history` from line 620), adding `app: INestApplication` as the first parameter.
- `history` becomes `(app, orgId, accountId, query = '')`. It keeps `ALICE` hard-coded and returns the unawaited `send(...)` request.
- `archive` and `unarchive` keep their `.expect(200)`. `createBill` and `addRecurring` keep returning `.body`.
- Import `send`, `base`, `createAccount` and `ALICE` from `./build-bank-test-app.js`, and only what is used.
- Do **not** import `./in-memory-bank-repos.js`.
- The file should come out at about 80 lines, under the `max-lines: 300` warning.

`support/bill-payments.repo-queries.ts`:

- `ledgerOf(repos, accountId)` reads `repos.transactions.rows`.
- `recurringOf(repos, providerId)` reads `repos.bills.rows`.
- `billOf(repos, providerId): number` returns `recurringOf(repos, providerId)[0].id`.
- Copy the filter logic verbatim from the original file.
- Use `import type { InMemoryBankRepos } from './in-memory-bank-repos.js'`.

Support files are not spec files, so they do not get Jest globals. Avoid `expect` and other globals in them. `archive` uses supertest's `.expect`, which is a method, so it is fine.

## Files to Change

- `backend/src/bank/tests/support/bill-payments.fixtures.ts`: new
- `backend/src/bank/tests/support/bill-payments.repo-queries.ts`: new
