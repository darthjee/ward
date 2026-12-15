# Plan: Move bank reconciliations sources to backend/src/bank/reconciliations

Issue: [312-move-bank-reconciliations-sources-to-backend-src-bank-reconciliations.md](../../issues/312-move-bank-reconciliations-sources-to-backend-src-bank-reconciliations.md)

## Overview
Move the 12 reconciliation sources and their DTO file into `backend/src/bank/reconciliations/`, then fix
every import and `jest.mock` path that points at them. Pure move: no behaviour, API, schema or
migration change.

See [backend.md](backend.md) for the full plan.
