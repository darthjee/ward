# Plan: Move bank provider-bills sources to backend/src/bank/provider-bills

Issue: [316-move-bank-provider-bills-sources-to-backend-src-bank-provider-bills.md](../../issues/316-move-bank-provider-bills-sources-to-backend-src-bank-provider-bills.md)

## Overview
Move the 11 provider-bill sources and their 3 DTOs into `backend/src/bank/provider-bills/` with `git mv`, then fix every import and `jest.mock` path that points at them. Pure move: no behaviour, API, route, schema or migration change.

See [backend.md](backend.md) for the full plan.
