# Plan: Move bank tests to backend/tests/bank

Issue: [259-move-bank-tests-to-backend-tests-bank.md](../../issues/259-move-bank-tests-to-backend-tests-bank.md)

## Overview
Move `backend/src/bank/tests/` (191 `.ts` files: 144 at the top level plus `support/`) to `backend/tests/bank/` with `git mv`. Then rewrite every relative specifier that climbs out of the old `tests/` folder (imports and `jest.mock` / `jest.requireActual` paths) so it points into `src/`. The shared Jest, tsconfig and ESLint tooling from #254 already handles `tests/`, so no config changes are needed.

See [backend.md](backend.md) for the full plan.
