# Preference and data model

## Preference

Extend `bank_reminder_preferences` with `in_app_enabled`, boolean, not null, default `false`. A
separate store is not used: the lead window and the sweep cursor are shared, and the claim already
locks this row.

- A missing row means `enabled: false`, `in_app_enabled: false`, `lead_days: 3`. Reading creates
  nothing.
- Writing one channel flag never changes the other.
- `last_swept_at` stays one cursor for both channels, and any preference write resets it, as today.

## Notifications

New table `bank_reminder_notifications`. A row **is** the delivery: there is no status, attempt
count or lease, because inserting it is the whole delivery.

| Column | Notes |
| --- | --- |
| `id` | Primary key |
| `user_id` | Logical Auth user id, no FK |
| `kind` | `debt`, `provider_bill` or `bill` |
| `source_account_id` | Logical id |
| `source_bill_id` | `0` for debts, never `NULL` |
| `nominal_date` | `YYYY-MM-DD` |
| `bill_name`, `account_name` | Snapshot; sized like their sources |
| `amount` | Nullable decimal, sized like its source |
| `currency` | Snapshot |
| `read_at` | Nullable datetime; the only column written after insert |
| `created_at` | |

- **Occurrence identity**, unique in the database:
  `(user_id, kind, source_account_id, source_bill_id, nominal_date)`. `lead_days` is not part of it.
- A second index serves the list: `(user_id, created_at, id)`.
- The sweep needs an index for selecting in-app preferences by cursor, matching the existing email
  one.

## Read state and retention

- `read_at` is user-facing state only. It plays no part in delivery.
- Rows are **kept indefinitely**: the row is the idempotency record. There is no delete, clear or
  pruning. A later feature that removes an item from view must keep the row.

## Migration

Additive only: the column, its index and the new table. It creates no rows, opts nobody in, and
rewrites no preference or delivery data. `bank_reminder_deliveries` is not touched.

## Reference

- [Preference and delivery model](https://github.com/darthjee/ward/blob/main/docs/agents/modules/bank/bills.md#preference-and-delivery-model)
- [Preference entity](https://github.com/darthjee/ward/blob/main/backend/src/bank/entities/reminder-preference.entity.ts)

## Required tests

- After the migration, existing preferences and deliveries are unchanged and `in_app_enabled` is
  false.
- The database rejects a second row with the same identity, including for a debt.
- Marking read changes only `read_at`, and never makes the occurrence deliverable again.
