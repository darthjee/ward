# Plan: Move Bank reconciliation test support into support/reconciliations

Issue: [352-move-bank-reconciliation-test-support-into-support-reconciliations.md](../../issues/352-move-bank-reconciliation-test-support-into-support-reconciliations.md)

## Overview
Move the 4 reconciliation test helpers from the flat `backend/tests/bank/support/` root into `support/reconciliations/`, and update every import that points to them. Pure relocation: no behaviour, configuration or `backend/src/` change.

See [backend.md](backend.md) for the full plan.
