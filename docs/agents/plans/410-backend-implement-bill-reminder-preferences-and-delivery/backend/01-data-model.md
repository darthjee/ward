# Data model and registration

Relies on [model.md](../../../specs/bill-reminders/model.md): Preference model, Delivery model,
Migration.

- Entities for `bank_reminder_preferences` and `bank_reminder_deliveries`. `source_bill_id` is
  `NOT NULL` (`0` for debts). `nominal_date` is a `date` mapped to `string`. `user_id` and the source
  ids are logical, with no relations.
- One migration creating both tables, a unique index on `user_id`, and the unique key
  `(user_id, kind, source_account_id, source_bill_id, nominal_date, lead_days)`. The identity
  lookup is a left prefix of it. Add an index on `(enabled, last_swept_at, id)` for the listing.
  `down` drops both tables. No rows, no backfill, no change to existing tables.

## Files to Change

- `backend/src/bank/entities/reminder-preference.entity.ts`,
  `backend/src/bank/entities/reminder-delivery.entity.ts` (new): follow `category.entity.ts`.
- `backend/src/database/migrations/20261231120033-bank-create-reminders.ts` (new): follow
  `20261225120031-bank-create-categories.ts` and `helpers.ts`.
- `backend/src/bank/bank-routes.module.ts`, `backend/src/bank/bank.module.ts`: add both entities to
  `TypeOrmModule.forFeature`.
- `backend/tests/support/database/integration/test-data-source.ts`: register the migration in
  `MIGRATIONS` (`migrations-registry.integration-spec.ts` checks it).
- `backend/tests/support/bank/build-bank-test-app.ts` and
  `backend/tests/support/bank/in-memory/`: in-memory repositories for both entities, including the
  unique-key errors.
