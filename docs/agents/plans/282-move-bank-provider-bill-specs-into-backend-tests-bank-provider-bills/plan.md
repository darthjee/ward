# Plan: Move Bank provider-bill specs into backend/tests/bank/provider-bills/

Issue: [282-move-bank-provider-bill-specs-into-backend-tests-bank-provider-bills.md](../../issues/282-move-bank-provider-bill-specs-into-backend-tests-bank-provider-bills.md)

## Overview
Content-preserving move of the 7 provider-bill specs from the flat `backend/tests/bank/` folder
into `backend/tests/bank/provider-bills/` (part of Epic #277), following the same three-commit
pattern used by #279 (accounts). Only directories, relative import specifiers and
`jest.mock` / `jest.requireActual` paths change; no config is touched.

See [backend.md](backend.md) for the full plan.
