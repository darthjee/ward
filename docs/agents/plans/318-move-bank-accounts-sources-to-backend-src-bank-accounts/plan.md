# Plan: Move bank accounts sources to backend/src/bank/accounts

Issue: [318-move-bank-accounts-sources-to-backend-src-bank-accounts.md](../../issues/318-move-bank-accounts-sources-to-backend-src-bank-accounts.md)

## Overview
Move the ten account sources and three account DTOs into `backend/src/bank/accounts/`, and the three nested details DTOs into `backend/src/bank/account-types/dto/`. Split and move two specs so the tests mirror the source, then update the docs that close Epic #297. No behaviour change.

**Blocked by #317** (`bills/`): do not start until it is merged into `main` and `main` is merged into `issue-318`.

See [backend.md](backend.md) for the full plan.
