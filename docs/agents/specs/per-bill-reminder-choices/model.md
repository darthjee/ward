# Model and data

## Setting identity

A setting is identified by the personal owner, the kind and **one stable source id**. It is never
keyed by a name, description or due date.

| Bill | `kind` | `source_id` |
| --- | --- | --- |
| Debt | `debt` | Debt account id |
| Recurring provider bill | `provider_bill` | Provider bill id |
| One-off bill | `bill` | Provider bill id |

The kinds are the delivery kinds. A provider bill's kind cannot change, so its setting never moves
to another identity.

## Bill settings table

New Bank table `bank_reminder_bill_settings`:

| Column | Notes |
| --- | --- |
| `id` | Primary key |
| `user_id` | Logical Auth user id, no FK |
| `kind` | `debt`, `provider_bill` or `bill` |
| `source_id` | Logical id, no FK |
| `enabled` | Boolean, not null, default `true` |
| `lead_days` | Nullable integer, `1` to `90`; `NULL` inherits |
| `created_at`, `updated_at` | |

- Unique on `(user_id, kind, source_id)`, which also serves the per-owner read.
- A missing row means `enabled: true`, `lead_days: null`. A row holding those values means the
  same. Reading never creates a row.
- `enabled: true` is not an opt-in: the owner-wide preference still decides.
- Rows of archived, hidden or deleted bills are inert. There is no cleanup.

## Preference table

`bank_reminder_preferences` gains `bill_settings_version`, integer, not null, default `0`. It
changes on every bill setting write and is never exposed. The sweep uses it to avoid marking an
owner as swept over a newer setting (see [delivery.md](delivery.md#marking-an-owner)).

## Delivery rows

`bank_reminder_deliveries` keeps its columns and unique key. The occurrence identity does not
gain the bill setting. `lead_days` records the **effective** window when the row is created, so it
can now be any value from `1` to `90`.

## Migration

Additive only: the new table with its unique index, and the new preference column. It creates no
setting, preference or delivery rows, rewrites none and sends nothing.

## Reference

- [Preference and delivery model](https://github.com/darthjee/ward/blob/main/docs/agents/modules/bank/bills.md#preference-and-delivery-model)
- [Reminders migration](https://github.com/darthjee/ward/blob/main/backend/src/database/migrations/20261231120033-bank-create-reminders.ts)

## Required tests

- The migration backfills nothing and leaves existing preferences and delivery identities intact,
  with `bill_settings_version` at `0`.
- The database rejects a second setting with the same owner, kind and source id.
- A debt account and a provider bill with the same numeric id keep separate settings.
