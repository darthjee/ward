# Plan: Backend: add `counterparty` field to `Transaction`

Issue: [382-backend-add-counterparty-field-to-transaction.md](../../issues/382-backend-add-counterparty-field-to-transaction.md)

## Overview

Add an optional, free-text `counterparty` column to `bank_transactions`, validated and wired
through create/edit/serialization and the ledger query exactly like `description`/`notes`. All
code changes are in `backend/`; the frontend half already shipped in #383/#384.

See [backend.md](backend.md) for the full plan.
