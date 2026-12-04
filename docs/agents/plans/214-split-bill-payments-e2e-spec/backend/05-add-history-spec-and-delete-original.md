# Add history and owner-contexts spec, delete original, verify parity

Create `bill-payments.history.e2e-spec.ts` with top-level title `bill payments - history and owner contexts (e2e)`:

- Inside `describe.each(CONTEXTS)`: copy `describe('bill history')` from original lines 619–752. Drop its local `history` and call the fixtures' `history(app, orgId, accountId, query)`.
- As a sibling of `describe.each`, still inside the top-level describe: copy `describe('owner contexts')`, lines 755–830, with its local `CASES` table, which stays local. It builds its GET paths inline with `send`, as it does today.

Module scope and setup:

- The same six `jest.mock` lines.
- Its own `let app` / `let repos`. Both blocks read `repos` directly: `repos.accounts.delete` in bill history, and `repos.billPayments.rows` in owner contexts at line 809.
- Imports:
  - `ADMIN`, `BOB_ORG` and `ALICE_ORG`, needed by owner contexts
  - `BOB`, `send`, `base` and `NOT_FOUND_BODY` as used
  - `ownerKeysIn`, used in bill history
  - `recurringOf`/`billOf` from repo-queries
  - The fixtures builders and path builders that owner contexts uses: `occurrencePath`, `perBillPath`, `billPaymentPath`, `paid`, `debt`, `provider` and so on

Then:

1. Delete `backend/src/bank/tests/bill-payments.e2e-spec.ts`.
2. **Parity check:**
   1. Run `docker-compose run --rm ward_tests yarn jest src/bank/tests/bill-payments --json --outputFile=/tmp/after.json`.
   2. Strip each new file's top-level title from the `fullName`s, sort, and diff against the step 01 baseline.
   3. The diff must be empty and the counts equal. Record both counts in the PR description.
3. Check that `support/bill-payments.fixtures.ts` has no direct import of `in-memory-bank-repos`, and that `ledgerOf`, `recurringOf` and `billOf` are defined only in `support/bill-payments.repo-queries.ts` (grep).
4. Run the full CI checks listed in `backend.md`.

## Files to Change

- `backend/src/bank/tests/bill-payments.history.e2e-spec.ts`: new
- `backend/src/bank/tests/bill-payments.e2e-spec.ts`: deleted
