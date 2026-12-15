# Plan: Move bank calendar sources to backend/src/bank/calendar

Issue: [311-move-bank-calendar-sources-to-backend-src-bank-calendar.md](../../issues/311-move-bank-calendar-sources-to-backend-src-bank-calendar.md)

## Overview
Move the Bank calendar controller, service, query, totals and DTO into `backend/src/bank/calendar/`, and move one cross-concern spec out of `backend/tests/bank/calendar/`. Pure move: only import lines change.

See [backend.md](backend.md) for the full plan.
