# Plan: Split oversized bank transactions and transfers specs

Issue: [236-split-oversized-bank-transactions-and-transfers-specs.md](../../issues/236-split-oversized-bank-transactions-and-transfers-specs.md)

## Overview
Split eight oversized bank transaction/transfer specs (five e2e, three unit) into
dotted-name aspect files of at most 300 lines each. Shared setup moves into new,
domain-named support files under `backend/src/bank/tests/support/`. Test count,
coverage and behavior stay the same. The work is backend-only.

See [backend.md](backend.md) for the full plan.
