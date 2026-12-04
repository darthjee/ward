# Plan: Split bills e2e spec

Issue: [215-split-bills-e2e-spec.md](../../issues/215-split-bills-e2e-spec.md)

## Overview
Split `backend/src/bank/tests/bills.e2e-spec.ts` (548 lines) into `bills.crud.e2e-spec.ts`,
`bills.not-found.e2e-spec.ts` and `bills.races.e2e-spec.ts`, with two thin support modules
(`support/bills.fixtures.ts`, `support/bills.repo-queries.ts`) following the layout #214 used
for `bill-payments`. The split is test-only and must keep the executed case count at
exactly 119.

See [backend.md](backend.md) for the full plan.
