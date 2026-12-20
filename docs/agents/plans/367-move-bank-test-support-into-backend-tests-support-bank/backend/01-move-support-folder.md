# Move the support folder

Move every file under `backend/tests/bank/support/` to `backend/tests/support/bank/` with `git mv`, keeping the sub-folders (`accounts/`, `bills/`, `in-memory/`, ...), all file names, and the five files at the folder root (`bank-e2e.ts`, `build-bank-test-app.ts`, `lock-states-e2e.ts`, `org-roles.fixtures.ts`, `owner-matrix.ts`). Re-count the files first (49 at planning time). Afterwards `backend/tests/bank/support/` must no longer exist.

## Files to Change
- `backend/tests/bank/support/**` — renamed to `backend/tests/support/bank/**` (49 files, `git mv`)
