# MySQL integration coverage

Register the migration in `MIGRATIONS` and `ReminderNotification` in `ENTITIES` (the registry spec fails otherwise).

New spec `bank-schema.reminder-notifications.integration-spec.ts`:

- Migrate up to `BankCreateTransferSchedules20261231120034`, seed a preference and a delivery, then run the new migration: both rows are unchanged, `in_app_enabled` is `0` and the notification table is empty.
- Columns and both new notification indexes, plus the preference index.
- A second row with the same identity is rejected, including a debt with `source_bill_id = 0`; `NULL` there is rejected; another user or nominal date is accepted.
- `undoLastMigration` removes the table, column and index, and keeps the preference and delivery rows.

Existing specs that count or list migrations and tables:

- `bank-schema.down`: undo the new migration first (and update the test title).
- `bank-schema.provider-bills`: `undoDownToProviderBills` goes from 8 to 9 undos.
- `migrations-round-trip`: add `bank_reminder_notifications` to the Bank table list, between deliveries and preferences.

Add a table name constant to `bank-seed.ts`.

Relies on: [model.md, Required tests](../../../specs/in-app-notification-center-delivery-of-bill-reminders/model.md#required-tests)

## Files to Change

- `backend/tests/support/database/integration/test-data-source.ts`
- `backend/tests/support/database/integration/bank-seed.ts`
- `backend/tests/database/integration/bank-schema.reminder-notifications.integration-spec.ts` (new)
- `backend/tests/database/integration/bank-schema.down.integration-spec.ts`
- `backend/tests/database/integration/bank-schema.provider-bills.integration-spec.ts`
- `backend/tests/database/integration/migrations-round-trip.integration-spec.ts`
