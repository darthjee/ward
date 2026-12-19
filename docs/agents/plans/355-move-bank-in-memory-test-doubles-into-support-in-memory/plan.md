# Plan: Move Bank in-memory test doubles into support/in-memory

Issue: [355-move-bank-in-memory-test-doubles-into-support-in-memory.md](../../issues/355-move-bank-in-memory-test-doubles-into-support-in-memory.md)

## Overview
Move the 10 `in-memory-*` files from `backend/tests/bank/support/` into `support/in-memory/`, and update only the paths that point to or from them. Blocked by #353 and #354, which must be merged first.

See [backend.md](backend.md) for the full plan.
