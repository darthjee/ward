# Split bill-payments undo e2e spec
`bill-payments.undo.e2e-spec.ts` (303 lines) has two describes:
- `undo`: 5 its, plus a nested `archived accounts` describe with 4 its, lines 52–170
- `per provider bill`: 9 its, lines 171–300

Steps:
1. Move `per provider bill` into a new `bill-payments.per-bill.e2e-spec.ts`, inside the same `describe.each`. Reuse `support/bill-payments.fixtures.ts` and `support/bill-payments.repo-queries.ts`. Target is about 180 lines.
2. Keep `undo`, including its nested archived-accounts describe, in the original file. Target is about 175 lines. Adjust that file's top-level suite title, if needed, so that it describes only undo.

No new support file is needed.

## Files to Change
- `backend/src/bank/tests/bill-payments.undo.e2e-spec.ts`: remove `per provider bill`
- `backend/src/bank/tests/bill-payments.per-bill.e2e-spec.ts`: new; the per-provider-bill cases
