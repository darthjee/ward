# Plan: Move bank accountant sources to backend/src/bank/accountant

Issue: [310-move-bank-accountant-sources-to-backend-src-bank-accountant.md](../../issues/310-move-bank-accountant-sources-to-backend-src-bank-accountant.md)

## Overview
This is a move/refactor only. It moves the three accountant sources into `backend/src/bank/accountant/` and their two DTOs into `backend/src/bank/accountant/dto/`, then rewrites every relative import and `jest.mock` path that the move breaks. Nothing changes in behaviour, API, routes, schema or migrations. It is the first of the nine moves in Epic #297 and sets the pattern for #311 to #318.

See [backend.md](backend.md) for the full plan.
