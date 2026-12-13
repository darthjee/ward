# Plan: Move Bank transfer-link specs into backend/tests/bank/transfer-links/

Issue: [285-move-bank-transfer-link-specs-into-backend-tests-bank-transfer-links.md](../../issues/285-move-bank-transfer-link-specs-into-backend-tests-bank-transfer-links.md)

## Overview
Content-preserving move of the 8 transfer-link specs from the flat `backend/tests/bank/` folder
into `backend/tests/bank/transfer-links/` (Epic #277), changing only relative import /
`jest.mock` / `jest.requireActual` specifiers. Backend-only.

See [backend.md](backend.md) for the full plan.
