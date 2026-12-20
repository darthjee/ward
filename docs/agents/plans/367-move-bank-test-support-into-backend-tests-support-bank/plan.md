# Plan: Move Bank test support into backend/tests/support/bank

Issue: [367_move-bank-test-support-into-backend-tests-support-bank.md](../issues/367-move-bank-test-support-into-backend-tests-support-bank.md)

## Overview
Move the Bank test support code from `backend/tests/bank/` into `backend/tests/support/bank/`, following the layout already used by Auth, Core, Database and Mail (Epic #363). The move is rename-only: file contents change only where a path or import specifier must change. This is the last sub-issue of the epic, so it also removes the transition note from the test convention.

See [backend.md](backend.md) for the full plan.
