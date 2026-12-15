# Plan: Move bank bills sources to backend/src/bank/bills

Issue: [317-move-bank-bills-sources-to-backend-src-bank-bills.md](../../issues/317-move-bank-bills-sources-to-backend-src-bank-bills.md)

## Overview
Move the 16 bill sources into `backend/src/bank/bills/` and their 4 DTOs into `backend/src/bank/bills/dto/` with `git mv`, then rewrite import paths in the moved files, 13 other source files and 12 test files. Pure move: no behaviour, API, route, schema or migration change.

See [backend.md](backend.md) for the full plan.
