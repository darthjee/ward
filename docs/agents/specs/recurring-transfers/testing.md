# Testing

All suites, lint, typecheck and build run through `docker-compose`.

## Model and migration

MySQL integration: tables, both unique keys, `ON DELETE SET NULL` on `transfer_id` (delete-both
and unlink leave a `generated` row), cascade from account and schedule deletion, `down` keeps
transactions, no rows created on upgrade.

## Recurrence

Unit: monthly and yearly, day 29 / 30 / 31 clamps, 29 February, weekend shift across a month and
year end, `floor`, `ends_on` inclusive, late window at 0, 3 and 4 days, never future-dated,
creation and resume inside the window generate nothing earlier, recurrence edit moves the floor
and other edits do not, `next_occurrence`. Existing bill recurrence specs stay unchanged.

## Lifecycle and generated pairs

- Every status transition and no-op, and `SCHEDULE_STOPPED`.
- Skip and unskip rules, including skipping a `failed` row.
- Due-day edit after a generated or skipped period creates no second pair.
- Archived, missing, wrong type and currency-changed accounts give the listed `suppressed`
  reasons, and unarchiving does not regenerate.
- Generated pairs: mirrored edit, delete-both, unlink, cleared sides and reconciliation locks
  behave as manual transfers; delete or unlink never regenerates.

## API

E2e for personal and organization routes: every field rule and error code in the check order,
role matrix, uniform `404` / `422` for foreign records, pagination, cache headers and
invalidation, the 100-schedule cap, the same `422` for a foreign and an unknown source with an
over-precise amount, accounts changed to another currency without `amount`, `transfer.schedule_id`, occurrence `source_account` after a source edit, and unchanged manual transfer and link / unlink behaviour.

## Sweep

MySQL integration: one transfer row, two mirrored rows and one occurrence per due occurrence;
two concurrent sweeps make one pair; sweep against a concurrent edit, pause, skip, delete and
account archive; a failure between the pair write and the occurrence write saves neither;
retry on a later day only, stopping at 3; a `failed` row retried or skipped after a due-day
edit takes the new dates; deadlock records no attempt; 100-schedule and time
limits with `has_more`; one schedule's error does not stop the others; lock order matches manual
transfers.

## Security and operations

Missing, wrong and unset secret give `404` and load nothing; short or reused secret fails boot;
response and logs carry no financial data or owner ids; invalidation paths are exactly the owners
written, including mixed personal and organization batches, and none when nothing was written,
asserted on the sweep's actual `X-Cache-Invalidate` response header.

## Frontend

Jasmine: menu and context switch, list / empty / pagination, form rules (currency filtering,
yearly month, frequency read-only), detail actions per status and role, skip / unskip,
confirmations, loading, error, `404` and `409` handling, ledger "Scheduled" marker including a
response without `schedule_id`.

## Reference

- [Contributing: tests](https://github.com/darthjee/ward/blob/main/docs/agents/contributing.md)
- [Epic #228](https://github.com/darthjee/ward/issues/228)

## Required tests

This part is the matrix itself; the implementation issues are accepted when it passes.
