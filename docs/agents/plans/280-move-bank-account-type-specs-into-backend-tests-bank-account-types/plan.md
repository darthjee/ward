# Plan: Move Bank account-type specs into backend/tests/bank/account-types/

Issue: [280-move-bank-account-type-specs-into-backend-tests-bank-account-types.md](../../issues/280-move-bank-account-type-specs-into-backend-tests-bank-account-types.md)

## Overview
Move the 18 account-type specs from the flat `backend/tests/bank/` folder into
`backend/tests/bank/account-types/` with `git mv`. Rewrite only their relative import / `jest.mock` /
`jest.requireActual` specifiers (one extra `../`), then reorder imports so `yarn lint` passes.
Backend-only, content-preserving.

See [backend.md](backend.md) for the full plan.
