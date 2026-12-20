# Fix relative paths inside moved files

Some moved files reach outside their folder with relative paths that change once they move:
- Files that leave `tests/bank/support/` keep their depth, so paths into `src/` are unchanged. This includes the `jest.requireActual` to `src/` in `in-memory-transfer-counterpart.query.ts`.
- The two root files (`account.ts`, `bank-controllers.ts`) move one level deeper, so `'../../src/…'` becomes `'../../../src/…'`.
- In the moved helpers, `'../../account.test-support.js'` becomes `'../account.js'`.

Check each moved file for `../` paths, and correct only those that now resolve to the wrong place. Do not touch `src/` code.

## Files to Change
- `backend/tests/support/bank/account.ts` — `'../../src/…'` becomes `'../../../src/…'` where present
- `backend/tests/support/bank/bank-controllers.ts` — `'../../src/…'` becomes `'../../../src/…'` where present
- `backend/tests/support/bank/**` helpers importing `account.test-support.js` — become `'../account.js'` (or the correct relative path)
