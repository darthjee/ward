# Plan: Split oversized bank calendar specs

Issue: [238-split-oversized-bank-calendar-specs.md](../../issues/238-split-oversized-bank-calendar-specs.md)

## Overview
Split `backend/src/bank/tests/calendar.e2e-spec.ts` (362 lines, 45 cases) and
`backend/src/bank/tests/calendar-units.spec.ts` (337 lines, 19 cases) into smaller,
behavior-focused specs, each at most 300 lines. Shared setup moves into two new support files.
No production code changes, and the test case count stays at 64.

See [backend.md](backend.md) for the full plan.
