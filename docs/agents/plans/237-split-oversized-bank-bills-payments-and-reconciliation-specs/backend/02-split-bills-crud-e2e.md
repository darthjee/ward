# Split bills CRUD e2e spec
`bills.crud.e2e-spec.ts` (326 lines) already uses `support/bills.fixtures.ts` and `support/bills.repo-queries.ts`. Move the `update` describe (8 its, about lines 179–294) into a new `bills.update.e2e-spec.ts`, inside the same `describe.each(CONTEXTS)`, and copy the setup it needs (lines 1–27). This leaves create and show (6), list (3) and delete (3) in `bills.crud.e2e-spec.ts`, at about 210 lines. The new file is about 145 lines. No new support file is needed.

## Files to Change
- `backend/src/bank/tests/bills.crud.e2e-spec.ts`: remove the `update` describe
- `backend/src/bank/tests/bills.update.e2e-spec.ts`: new; the bills update cases
