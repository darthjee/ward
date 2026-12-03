# Integration concurrency spec

Prove the lock order against real MySQL. The in-memory repos cannot show deadlocks or enforce
the FK RESTRICT.

Add `backend/src/database/tests/integration/transfer-pair.integration-spec.ts`. Model it on the
`Promise.allSettled` concurrency tests in `bill-payments.integration-spec.ts` (l.176-300) and use
`test-data-source.ts`.

- **Two concurrent mirrored edits on one pair**, one started from each side:
  - both settle, with no `500` and no unmapped deadlock;
  - the final state is a consistent mirror (`a.amount === -b.amount`) and equals one of the two
    submitted values;
  - any loser answers `409 CONCURRENT_UPDATE` only through `mapDeadlock`.
- **A mirrored edit racing a `DELETE` of the same pair**: one wins. The loser answers 404 or 409
  (never 500), and the database is left with either both rows plus the transfer row, or none of
  the three.
- **Delete order under the FK**: deleting a pair succeeds with `ON DELETE RESTRICT` in place, so
  the transactions are removed before the transfer row.

Run with `docker-compose run --rm ward_tests yarn test:integration`.

## Files to Change

- `backend/src/database/tests/integration/transfer-pair.integration-spec.ts` — new.
