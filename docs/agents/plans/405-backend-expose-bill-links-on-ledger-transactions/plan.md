# Plan: Backend: expose bill links on ledger transactions

Issue: [405-backend-expose-bill-links-on-ledger-transactions.md](../../issues/405-backend-expose-bill-links-on-ledger-transactions.md)

## Overview

Ledger rows and transaction responses gain a read-only `bill` key (`{ kind, id, description,
due_date }` or `null`), derived from `bank_bill_payments` with one owner-scoped query per response
or ledger page. No migration, route, module or cache change.

See [backend.md](backend.md) for the full plan.
