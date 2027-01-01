# Model and migration

Add the two tables and their entities. No behaviour yet.

Relies on:

- [Schedules](../../../specs/recurring-transfers/model.md#schedules)
- [Occurrences](../../../specs/recurring-transfers/model.md#occurrences)
- [Migration](../../../specs/recurring-transfers/model.md#migration)
- [Model and migration tests](../../../specs/recurring-transfers/testing.md#model-and-migration)

## Files to Change

- `backend/src/bank/entities/transfer-schedule.entity.ts` (new): `bank_transfer_schedules`,
  `amount` with the existing bigint transformer.
- `backend/src/bank/entities/transfer-occurrence.entity.ts` (new): `bank_transfer_occurrences`.
- `backend/src/database/migrations/20261231120034-bank-create-transfer-schedules.ts` (new):
  tables, both unique keys, unique `transfer_id`, indexes, FKs (raw SQL where unsafe, as in
  `bank-create-transfers`); `down` drops both tables.
- `backend/src/bank/bank-routes.module.ts`, `backend/src/bank/bank.module.ts`: `forFeature`.
- `backend/tests/support/database/integration/test-data-source.ts`: register the migration and
  both entities (the registry integration spec requires it).
- `backend/tests/database/migrations/bank-create-transfer-schedules-migration.spec.ts` (new).
- `backend/tests/database/integration/bank-schema.transfer-schedules.integration-spec.ts` (new):
  unique keys, `SET NULL` on transfer delete, cascades from account and schedule, `down` keeps
  transactions, no rows on upgrade.
