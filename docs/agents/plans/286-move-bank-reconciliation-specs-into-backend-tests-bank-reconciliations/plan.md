# Plan: Move Bank reconciliation specs into backend/tests/bank/reconciliations/

Issue: [286-move-bank-reconciliation-specs-into-backend-tests-bank-reconciliations.md](../../issues/286-move-bank-reconciliation-specs-into-backend-tests-bank-reconciliations.md)

## Overview
Content-preserving move of the 14 reconciliation specs from the flat `backend/tests/bank/` folder
into `backend/tests/bank/reconciliations/` (part of Epic #277), following the same three-commit
pattern used by #279 (accounts) and #282 (provider-bills). Only directories, relative import
specifiers and `jest.mock` / `jest.requireActual` paths change, plus the import reordering that
`import/order` requires. No config is touched.

See [backend.md](backend.md) for the full plan.
