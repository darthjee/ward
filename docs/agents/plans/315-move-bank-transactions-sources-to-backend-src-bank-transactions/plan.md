# Plan: Move bank transactions sources to backend/src/bank/transactions

Issue: [315-move-bank-transactions-sources-to-backend-src-bank-transactions.md](../../issues/315-move-bank-transactions-sources-to-backend-src-bank-transactions.md)

## Overview
Move the 7 transactions sources and their 2 DTOs into `backend/src/bank/transactions/`, then fix every
import and `jest.mock` path that points at them. Pure move: no behaviour, API, schema or migration change.

Blocked by #314 (itself blocked by #313): start only once both are merged into `main`.

See [backend.md](backend.md) for the full plan.
