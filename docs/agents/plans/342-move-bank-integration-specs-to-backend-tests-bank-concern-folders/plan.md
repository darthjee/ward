# Plan: Move Bank integration specs to backend/tests/bank concern folders

Issue: [342-move-bank-integration-specs-to-backend-tests-bank-concern-folders.md](../../issues/342-move-bank-integration-specs-to-backend-tests-bank-concern-folders.md)

## Overview
Move the 13 Bank query/service integration specs, and the two helpers only they use, from `backend/tests/database/integration/` to `backend/tests/bank/`, fix their relative imports, and update the docs that describe the layout. It is a pure move with no behavior change.

See [backend.md](backend.md) for the full plan.
