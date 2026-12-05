# Plan: Consolidate shared bank e2e constants

Issue: [221-consolidate-shared-bank-e2e-constants.md](../../issues/221-consolidate-shared-bank-e2e-constants.md)

## Overview
Test-only refactor inside `backend/src/bank/tests/`. A new leaf module, `support/bank-e2e.ts`, becomes the single declaration of `Body`, `CONTEXTS`, `uniqueName`, `ACCOUNT_NOT_FOUND` and `CURRENCY_MISMATCH`. Every local copy and every re-export is replaced with a direct import from it. No test behaviour, input or count changes.

See [backend.md](backend.md) for the full plan.
