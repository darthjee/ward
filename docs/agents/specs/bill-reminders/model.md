# Bill reminders: model and eligibility

Part of [the bill-reminders spec](README.md).

## Preference model

Table `bank_reminder_preferences`, at most one row per personal user.

| Column | Notes |
|---|---|
| `id` | Primary key |
| `user_id` | Logical Auth user id, unique, no FK |
| `enabled` | Boolean |
| `lead_days` | `3`, `7` or `14` |
| `last_swept_at` | Nullable datetime, the sweep cursor (see [delivery.md](delivery.md#sweep-and-trigger)); never exposed |
| `created_at`, `updated_at` | |

A missing row means `enabled: false`, `lead_days: 3`. Reading never creates a row. Disabling
keeps `lead_days`.

## Delivery model

Table `bank_reminder_deliveries`, one row per occurrence that reminders tried to send.

| Column | Notes |
|---|---|
| `id` | Primary key |
| `user_id` | Logical user id, no FK |
| `kind` | `debt`, `provider_bill` or `bill` |
| `source_account_id` | Debt account, or provider account. Logical id |
| `source_bill_id` | Provider bill id (recurring or one-off). **`0` for debts**, never `NULL` |
| `nominal_date` | `YYYY-MM-DD` |
| `lead_days` | The preference's value when the row was created |
| `status` | `sending`, `sent` or `failed` |
| `attempt_count` | `1` on the first claim |
| `sending_started_at`, `sent_at`, `failed_at` | Nullable datetimes |
| `last_error_code` | Nullable: `recipient_unavailable`, `mail_failed` or `lease_expired` |
| `created_at`, `updated_at` | |

Unique key: `(user_id, kind, source_account_id, source_bill_id, nominal_date, lead_days)`.
`source_bill_id` is `NOT NULL` because MySQL treats `NULL` values in a unique key as distinct,
which would allow duplicate debt rows.

The **occurrence identity** is the key without `lead_days`. A user gets one reminder per
occurrence identity: the claim looks the row up by identity, so changing the lead window never
sends a second reminder. `lead_days` is a snapshot.

Renaming a bill keeps its identity. A changed due date, schedule date, provider or source is a new
identity and can be reminded again; old rows are never rewritten or deleted.

## Eligibility

An occurrence is reminded when all of these hold:

- the preference is enabled and belongs to the source's **personal** owner;
- its kind is `debt`, `provider_bill` or `bill` (`credit_card` is excluded);
- its status is `open` (paid and skipped are out; inside the window an occurrence is never
  `overdue`);
- `today <= nominal_date <= today + lead_days`, with `today` in UTC;
- there is no `sent` delivery for its identity.

Occurrences come from the existing Calendar logic (`CalendarService` / `CalendarQuery` and the
occurrence generator), never from a second recurrence implementation. The Calendar filters by
**effective** date, so the sweep reads `from = today`, `to = today + lead_days + 2` (the largest
weekend shift) and then filters on `nominal_date`. Weekend shifts change neither eligibility nor
identity.

The Calendar rules therefore apply as they are: archived accounts produce nothing, recurring bills
and debts need a schedule with `show_in_calendar: true`, and one-off bills need an active provider
and use their exact due date. A missed window is not caught up: once `nominal_date < today`,
nothing is sent.

## Migration

One migration creates the two tables and their indexes. It creates no rows, sends nothing and adds
no column to existing tables. Both entities are registered in the resident `BankRoutesModule` and
in the lazy `BankModule`.

## Reference

- [Calendar: recurrence and occurrence shape](https://github.com/darthjee/ward/blob/main/docs/agents/modules/bank/bills/calendar.md)
- [calendar.service.ts](https://github.com/darthjee/ward/blob/main/backend/src/bank/calendar/calendar.service.ts)
- [bank-routes.module.ts](https://github.com/darthjee/ward/blob/main/backend/src/bank/bank-routes.module.ts)

## Required tests

- Missing row reads as disabled and `3`, and stays missing.
- Unique preference per user; unique delivery key, including two debt rows with `source_bill_id` `0`.
- Window edges for `3`, `7` and `14` days, each kind, and nominal dates that fall on a weekend.
- Paid, skipped, archived, hidden, card and organization occurrences are excluded.
- A lead change after a send does not send again; a due-date change creates a new identity.
- The migration creates no rows.
