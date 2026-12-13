# Plan: Move Bank bill specs into backend/tests/bank/bills/

Issue: [281-move-bank-bill-specs-into-backend-tests-bank-bills.md](../../issues/281-move-bank-bill-specs-into-backend-tests-bank-bills.md)

## Overview
Move the 15 bill specs from the flat `backend/tests/bank/` folder into a new `backend/tests/bank/bills/` subfolder (part of Epic #277), following the pattern of #279 / PR #291: a pure `git mv` commit, then a specifier-rewrite commit, then an `import/order` reorder commit. No test content changes.

See [backend.md](backend.md) for the full plan.
