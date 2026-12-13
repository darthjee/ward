# Plan: Move Bank account specs into backend/tests/bank/accounts/

Issue: [279-move-bank-account-specs-into-backend-tests-bank-accounts.md](../../issues/279-move-bank-account-specs-into-backend-tests-bank-accounts.md)

## Overview
Move the 20 account specs from the flat `backend/tests/bank/` folder into the
`backend/tests/bank/accounts/` subfolder using `git mv`, then make one mechanical rewrite that adds
exactly one `../` to every relative specifier in the moved files only. This covers imports,
`jest.mock(...)` and `jest.requireActual(...)`. This is the pilot child of Epic #277, so the
rewrite command and any surprises are recorded for #280–#288. The work is backend-only.

See [backend.md](backend.md) for the full plan.
