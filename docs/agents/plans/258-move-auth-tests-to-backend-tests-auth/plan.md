# Plan: Move auth tests to backend/tests/auth

Issue: [258-move-auth-tests-to-backend-tests-auth.md](../../issues/258-move-auth-tests-to-backend-tests-auth.md)

## Overview
Move all 78 files under `backend/src/auth/tests/` (top level, `integration/`, `support/`) to `backend/tests/auth/` with `git mv`, and rewrite their relative imports into `src/`. The shared Jest / tsconfig / ESLint / build config that #254 landed already handles `backend/tests/**` generically, so no config change is needed.

See [backend.md](backend.md) for the full plan.
