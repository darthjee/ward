# Plan: Move Bank accountant specs into backend/tests/bank/accountant/

Issue: [287-move-bank-accountant-specs-into-backend-tests-bank-accountant.md](../../issues/287-move-bank-accountant-specs-into-backend-tests-bank-accountant.md)

## Overview
Content-preserving move of the 7 accountant specs from the flat `backend/tests/bank/` folder into
`backend/tests/bank/accountant/`, rewriting only relative import / `jest.mock` /
`jest.requireActual` specifiers (each gains exactly one `../`). Same recipe as the merged sibling
moves #280–#283.

See [backend.md](backend.md) for the full plan.
