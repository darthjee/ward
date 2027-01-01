# Model and migration

Two tables of the `bank` module. Their entities are registered by the resident routes module, as
every bank entity; all logic stays in the lazy `BankModule`.

## Schedules

`bank_transfer_schedules`:

| Column | Notes |
| --- | --- |
| `id` | Primary key |
| `source_account_id` | Not null, FK `bank_accounts(id)` `ON DELETE CASCADE` |
| `destination_account_id` | Not null, FK `bank_accounts(id)` `ON DELETE CASCADE` |
| `amount` | `BIGINT` minor units, `1` to 10¹³ |
| `currency` | ISO 4217 code of both accounts when the amount was last saved |
| `description` | Nullable, at most 255 characters |
| `notes` | Nullable, at most 2000 characters |
| `frequency` | `monthly` or `yearly`, fixed at creation |
| `due_day` | 1 to 31 |
| `due_month` | 1 to 12 for `yearly`, `NULL` for `monthly` |
| `starts_on` | `DATE`, not null |
| `ends_on` | `DATE`, nullable, not before `starts_on` |
| `eligible_from` | `DATE`, not null, server-managed floor of nominal dates (see [Eligibility](recurrence.md#eligibility)). Never exposed |
| `status` | `active`, `paused` or `stopped` |
| `last_swept_on` | `DATE`, nullable, sweep cursor. Never exposed |
| `created_at`, `updated_at` | |

- Indexes: `(status, last_swept_on, id)` for the sweep, and one on each account column.
- **No owner columns.** A schedule is a child record: it inherits the owner through its source
  account, per the
  [ownership contract](https://github.com/darthjee/ward/blob/main/docs/agents/modules/bank.md#bank-ownership-contract).
  The service guarantees both accounts have that one owner. Owner-scoped queries join the source
  account.
- The application validates values and the accounts; no check constraint is added.
- `currency` exists because an account's currency may change while it has no transactions, which
  would silently change the meaning of `amount`.

## Occurrences

`bank_transfer_occurrences`: one row per nominal date that reached a recorded outcome. Future
occurrences are not pre-created.

| Column | Notes |
| --- | --- |
| `id` | Primary key |
| `schedule_id` | Not null, FK `bank_transfer_schedules(id)` `ON DELETE CASCADE` |
| `nominal_date` | `DATE`, not null |
| `period_key` | `YYYY-MM` for a monthly schedule, `YYYY` for a yearly one, from the nominal date |
| `effective_date` | `DATE`, not null |
| `state` | `generated`, `skipped`, `suppressed` or `failed` |
| `reason` | Nullable code, see below |
| `attempt_count` | Failed attempts; `0` unless the row was ever `failed` |
| `failed_on` | `DATE` (UTC) of the last failed attempt, nullable |
| `transfer_id` | Nullable, FK `bank_transfers(id)` **`ON DELETE SET NULL`**, unique |
| `created_at`, `updated_at` | |

- Unique `(schedule_id, nominal_date)` and unique `(schedule_id, period_key)`.
- `ON DELETE SET NULL` leaves delete-both and unlink unchanged. The row stays `generated` with no
  `transfer_id`, so it is never generated again.

| `state` | Meaning | `reason` | Final |
| --- | --- | --- | --- |
| `generated` | A pair was written | `NULL` | yes |
| `skipped` | The user skipped it | `NULL` | until unskipped |
| `suppressed` | An account could not be used when it was due | `account_archived`, `account_unavailable`, `currency_mismatch` | yes |
| `failed` | The write failed unexpectedly | `write_failed` | after 3 attempts, or once outside the late window |

## Migration

One migration `bank-create-transfer-schedules`, sorted after the latest existing one.

- Creates the two tables, their indexes and FKs. FKs that TypeORM cannot declare safely are raw
  SQL, as in the `bank-create-transfers` migration.
- Additive: no column on an existing table, no backfill, and no manual pair is turned into a
  schedule or an occurrence.
- `down` drops both tables. Generated pairs and their transactions survive.

## Reference

- [Bank: transfer model](https://github.com/darthjee/ward/blob/main/docs/agents/modules/bank/transfers/model.md)
- [Bank: accounts, archive vs delete](https://github.com/darthjee/ward/blob/main/docs/agents/modules/bank/accounts.md#archive-vs-delete)
- [Epic #228](https://github.com/darthjee/ward/issues/228)

## Required tests

See [Model and migration](testing.md#model-and-migration).
