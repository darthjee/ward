# Split ReconciliationService unit spec
`reconciliation.service.spec.ts` (400 lines) has:
- lines 1–32: the helpers `ticks`, `failureOf` and `expectConflict`, and a `beforeEach`. The `beforeEach` calls `buildReconciliationServices`, resets the `ReconciliationQuery` counters and calls `seedAccount`.
- describes: start (7), edit (3), cancel (2), tick (6), finish and undo (10), list and get (3)

Steps:
1. Create `support/reconciliation-service.helpers.ts` (about 45 lines). It exports `ticks`, `failureOf`, `expectConflict`, and a `setupReconciliationService()` that wraps the `beforeEach` body and returns `{ s, accountId }` (or the equivalent current names).
2. Keep in `reconciliation.service.spec.ts`: start, edit, cancel, and list and get. Target is about 200 lines.
3. Create `reconciliation.service.tick.spec.ts` with the tick cases. Target is about 100 lines.
4. Create `reconciliation.service.finish.spec.ts` with the finish and undo cases. Target is about 130 lines.

Every file uses the shared setup helper in its own `beforeEach`, so state stays isolated per test exactly as it is now.

## Files to Change
- `backend/src/bank/tests/support/reconciliation-service.helpers.ts`: new; the shared setup and assertion helpers
- `backend/src/bank/tests/reconciliation.service.spec.ts`: trimmed to start, edit, cancel, and list and get
- `backend/src/bank/tests/reconciliation.service.tick.spec.ts`: new; the tick cases
- `backend/src/bank/tests/reconciliation.service.finish.spec.ts`: new; the finish and undo cases
