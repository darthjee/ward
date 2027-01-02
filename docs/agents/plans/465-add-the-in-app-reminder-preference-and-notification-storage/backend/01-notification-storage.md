# Migration, notification entity and registration

Add a migration `20270101120035-bank-create-reminder-notifications.ts` (class `BankCreateReminderNotifications20270101120035`), additive only: no rows, no backfill, and `bank_reminder_deliveries` untouched.

`up`:

- Add `in_app_enabled` (`boolean`, not null, default `false`) to `bank_reminder_preferences`.
- Add the index `idx_bank_reminder_preferences_in_app_enabled_last_swept_at_id` on `(in_app_enabled, last_swept_at, id)`.
- Create `bank_reminder_notifications`, with no foreign keys and no `updated_at`:

| Column | Type |
| --- | --- |
| `id` | `idColumn()` |
| `user_id` | `int` |
| `kind` | `varchar(16)` |
| `source_account_id` | `int` |
| `source_bill_id` | `int`, not null (`0` for debts) |
| `nominal_date` | `date` |
| `bill_name` | `varchar(255)` (bill `description` / account `name`) |
| `account_name` | `varchar(255)` |
| `amount` | `decimal(18,4)`, nullable (see Notes in `backend.md`) |
| `currency` | `char(3)` |
| `read_at` | `datetime`, nullable |
| `created_at` | `createdAtColumn()` |

- Unique index `idx_bank_reminder_notifications_identity` on `(user_id, kind, source_account_id, source_bill_id, nominal_date)`.
- Index `idx_bank_reminder_notifications_user_id_created_at_id` on `(user_id, created_at, id)`.

`down` removes only what `up` added: drop the new table, then the preference index, then the column.

Add `ReminderNotification` (`entities/reminder-notification.entity.ts`), reusing `ReminderKind`, and the `inAppEnabled` property (`in_app_enabled`, default `false`) on `ReminderPreference`. Register the entity in both `forFeature` lists. No service or route uses it yet.

The e2e harness resolves every `forFeature` entity from its fake data source and throws for an unknown one, so it needs an in-memory notification repository (unique identity check, like the delivery one).

Unit spec for the migration with the fake query runner: call order, table name, index columns and uniqueness, no foreign keys, no `query` writing rows, and `down`.

Relies on: [model.md, Notifications](../../../specs/in-app-notification-center-delivery-of-bill-reminders/model.md#notifications) and [Migration](../../../specs/in-app-notification-center-delivery-of-bill-reminders/model.md#migration)

## Files to Change

- `backend/src/database/migrations/20270101120035-bank-create-reminder-notifications.ts` (new)
- `backend/src/bank/entities/reminder-notification.entity.ts` (new)
- `backend/src/bank/entities/reminder-preference.entity.ts`
- `backend/src/bank/bank.module.ts`
- `backend/src/bank/bank-routes.module.ts`
- `backend/tests/database/migrations/bank-create-reminder-notifications-migration.spec.ts` (new)
- `backend/tests/support/bank/in-memory/in-memory-reminder-repos.ts`
- `backend/tests/support/bank/in-memory/in-memory-bank-repos.ts`
- `backend/tests/support/bank/build-bank-test-app.ts`
