# Split accountant

**Current file.** `accountant.e2e-spec.ts` is 489 lines with 96 tests. It has three route groups inside `describe.each(CONTEXTS)`.

**New support file.** Add `support/accountant.fixtures.ts` (~90 lines). It holds:

- the constants `OCTOBER`, `isoDay`, `DAY_MS` (if needed) and `VALIDATION_FAILED`
- a factory `accountantE2e(getApp, getRepos)` that returns the ten helper closures, so call sites stay the same: `createProvider`, `transactionsPath`, `addTransaction`, `preview`, `mark`, `previewIds`, `sentAtOf`, `setSentAt`, `setForAccountant`, `snapshotMarks`
- `resetBankRows(repos)`, which is the body of the current `beforeEach` that wipes 5 repos

**Split by route group, then delete the original file:**

| File | Contents | Est. lines | Tests |
|---|---|---|---|
| `accountant.preview.e2e-spec.ts` | preview | ~185 | 46 |
| `accountant.mark.e2e-spec.ts` | mark sent / unsent | ~235 | 40 |
| `accountant.transactions.e2e-spec.ts` | transactions side effects | ~110 | 10 |

That adds up to 96.

**Every new file repeats:**

- the 7 `jest.mock` lines
- `beforeAll` and `afterAll`
- `beforeEach(() => resetBankRows(repos))`
- `describe.each(CONTEXTS)`
- `otherContext`

The `beforeEach` isolates the tests from each other, so there is no ordering risk.

## Files to Change

- `backend/src/bank/tests/accountant.e2e-spec.ts`: deleted, replaced by the three files below.
- `backend/src/bank/tests/accountant.preview.e2e-spec.ts` (new)
- `backend/src/bank/tests/accountant.mark.e2e-spec.ts` (new)
- `backend/src/bank/tests/accountant.transactions.e2e-spec.ts` (new)
- `backend/src/bank/tests/support/accountant.fixtures.ts` (new): the constants, the helper factory and `resetBankRows`.
