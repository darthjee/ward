# MySQL integration and verification

Relies on [testing.md](../../../specs/bill-reminders/testing.md) and the Required tests sections of
[model.md](../../../specs/bill-reminders/model.md) and
[delivery.md](../../../specs/bill-reminders/delivery.md).

- Integration: migration up and down with no rows created; unique preference; duplicate debt rows
  with `source_bill_id` `0` rejected; two concurrent sweeps giving one claim and one send; lease
  expiry; retry limit; no second attempt the same day; more than 100 owners and more than 500
  attempts across repeated calls.
- Verify the migration on the dev database. The TypeORM CLI reads `dist/`, so build first:
  `docker-compose run --rm ward_tests yarn build`, then `docker-compose run --rm ward_app yarn
  migration:run` and `migration:revert` (use `exec` while `make dev-up` is running).
- Run every command in [CI Checks](../backend.md#ci-checks), then check that existing Bill,
  Calendar, Auth and Mail specs pass with unchanged expectations.
- Hand the documentation and `.env.dev.sample` items of [Notes](../backend.md#notes) to their
  owners.

## Files to Change

- `backend/tests/database/integration/bank-schema.reminders.integration-spec.ts` (new): follow
  `bank-schema.categories.integration-spec.ts`.
- `backend/tests/bank/reminders/reminder-sweep.integration-spec.ts` (new): follow
  `tests/bank/bills/bill-payments.races.integration-spec.ts` and
  `tests/support/database/integration/migrated-data-source.ts`.
- `backend/tests/support/bank/reminders/` (new): seed and fake mail helpers.
