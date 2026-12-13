# Plan: Move Bank calendar specs into backend/tests/bank/calendar/

Issue: [288-move-bank-calendar-specs-into-backend-tests-bank-calendar.md](../../issues/288-move-bank-calendar-specs-into-backend-tests-bank-calendar.md)

## Overview
Content-preserving move of the 7 calendar specs from the flat `backend/tests/bank/` folder into
`backend/tests/bank/calendar/` (part of Epic #277). Only directories and relative import /
`jest.mock` / `jest.requireActual` specifiers change. Backend-only work.

See [backend.md](backend.md) for the full plan.
