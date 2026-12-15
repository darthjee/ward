# Plan: Move bank transfers sources to backend/src/bank/transfers

Issue: [314-move-bank-transfers-sources-to-backend-src-bank-transfers.md](../../issues/314-move-bank-transfers-sources-to-backend-src-bank-transfers.md)

## Overview
Move the 12 transfers sources and their DTO into `backend/src/bank/transfers/`, then fix every import
and `jest.mock` path that points at them. Pure move: no behaviour, API, schema or migration change.

Blocked by #313 (itself blocked by #312): start only once both are merged into `main`.

See [backend.md](backend.md) for the full plan.
