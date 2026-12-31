# Plan: Backend ledger filter query

Issue: [400-backend-ledger-filter-query.md](../../issues/400-backend-ledger-filter-query.md)

## Overview
Add optional `date_from`, `date_to` and `q` filters to the owner-scoped ledger route, filtering
before pagination while keeping balances computed over the full account ledger.

See [backend.md](backend.md) for the full plan.
