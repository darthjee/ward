# Plan: Split oversized bank accounts e2e specs

Issue: [234-split-oversized-bank-accounts-e2e-specs.md](../../issues/234-split-oversized-bank-accounts-e2e-specs.md)

## Overview

Bring six oversized bank e2e specs in `backend/src/bank/tests/` under 300 lines each, without changing what they test. Five specs get split into dotted `<subject>.<aspect>.e2e-spec.ts` files. The org-roles spec keeps its tests in one file and moves its route table into a support file. Repeated account-type scenarios (provider-expense / investment / debt) move into two new shared support files. The total test count stays at 851. Everything happens inside `backend/`, so the `backend` agent owns the whole plan.

See [backend.md](backend.md) for the full plan.
