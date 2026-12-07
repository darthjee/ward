# Split account.service.regular.spec.ts

`backend/src/bank/tests/account.service.regular.spec.ts` is 432 lines (53 tests). It has a
single `describe('AccountService')` with children `list`, `find (the detail)`, `find`,
`create`, `update` (L160-304, ~145 lines), `archive / unarchive`, `account_number masking`
and `delete`. There is no `beforeEach`; every `it` calls `setupAccountService(...)`.

1. Create `backend/src/bank/tests/account.service.regular.update.spec.ts` containing
   `describe('AccountService', () => { describe('update', …) })` with the `update` block moved
   verbatim (including its `it.each`). Imports it needs: `BadRequestException`,
   `NotFoundException` (`@nestjs/common`), `IsNull` (`typeorm`), `buildAccount`, `PERSONAL`
   (`./account.test-support.js`), `codeOf`, `setupAccountService`, `updateDto`
   (`./support/account-service-setup.js`), `ErrorCodes` (`../../core/http/error-codes.js`),
   `mysqlError` (`./support/in-memory-where.js`).
2. In the original file, remove the `update` block and drop now-unused imports
   (`NotFoundException` only if no longer used, etc.). Keep `IsNull`, `updateDto` and
   `BadRequestException` — the `account_number masking` block still uses them.
3. Replace the local `mysqlError(code)` helper (L7-9) in the original file with the
   equivalent export from `./support/in-memory-where.js` (already used by other bank specs;
   only the error message text differs, which no assertion depends on — confirm by running the
   spec). Drop the `QueryFailedError` import. If any assertion turns out to depend on the
   message, keep a local helper instead.

Expected: original ~280 lines, new file ~155 lines; 53 tests total across the two files.

## Files to Change
- `backend/src/bank/tests/account.service.regular.spec.ts` — remove `update` block, reuse `mysqlError` from support, prune imports
- `backend/src/bank/tests/account.service.regular.update.spec.ts` — new; holds the `update` block under the same `AccountService` wrapper
