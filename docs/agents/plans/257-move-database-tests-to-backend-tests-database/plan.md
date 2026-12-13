# Plan: Move database tests to backend/tests/database

Issue: [257-move-database-tests-to-backend-tests-database.md](../../issues/257-move-database-tests-to-backend-tests-database.md)

## Overview
Move `backend/src/database/tests/` (57 files) to `backend/tests/database/` with `git mv`, rewrite
the relative imports and the one filesystem path in the moved files to point into `src/`, and
update the two `auth` integration specs that import `test-data-source.ts`. No tooling change is
needed: the shared Jest / tsconfig / ESLint setup from #254 already covers `tests/**`.

See [backend.md](backend.md) for the full plan.
