# MySQL and end-to-end tests

MySQL integration, on `useMigratedDataSource()`: the Sweep cases (concurrency between two sweeps
and against edit, pause, skip, delete and archive; atomic rollback; retries; limits; lock order)
and the generated-pair lifecycle cases (mirrored edit, delete-both, unlink, cleared and
reconciliation locks, no regeneration).

End-to-end, on the in-memory bank app: `404` for a missing, wrong or unset secret with nothing
loaded; cache headers; the exact `X-Cache-Invalidate` of a mixed personal and organization batch,
and none when nothing was written; response and logs free of financial data and owner ids. Extend
the in-memory repositories only where the sweep needs an operator they lack.

Split spec files by concern to keep them readable.

Relies on: [sweep tests](../../../specs/recurring-transfers/testing.md#sweep),
[security tests](../../../specs/recurring-transfers/testing.md#security-and-operations),
[lifecycle tests](../../../specs/recurring-transfers/testing.md#lifecycle-and-generated-pairs).

## Files to Change

- `backend/tests/bank/transfer-schedules/transfer-schedule-sweep.integration-spec.ts` (new)
- `backend/tests/bank/transfer-schedules/transfer-schedule-sweep.concurrency.integration-spec.ts` (new)
- `backend/tests/bank/transfer-schedules/transfer-schedule-sweep.pairs.integration-spec.ts` (new)
- `backend/tests/bank/transfer-schedules/transfer-schedule-sweep.e2e-spec.ts` (new)
- `backend/tests/support/bank/transfer-schedules/` (sweep database setup)
- `backend/tests/support/bank/in-memory/` (only if needed)
