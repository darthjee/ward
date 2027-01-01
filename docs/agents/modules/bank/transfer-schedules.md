# Bank — Scheduled transfers

A saved transfer schedule between two accounts of one owner that periodically creates an ordinary
[linked transfer](transfers.md) pair. Delivered by the *Recurring / scheduled transfers* epic
([#228](https://github.com/darthjee/ward/issues/228)).

Per-endpoint reference:
[Routes — Bank → Transfer schedules](../../backend/routes/bank/transfer-schedules.md). Screens:
[UI — Scheduled transfers](ui.md#scheduled-transfers). Code:
`backend/src/bank/transfer-schedules/`.

## Product decision

- A **schedule** moves a fixed positive amount from a source account to a destination account of
  the same owner, `monthly` or `yearly`, open-ended unless it has an end date.
- When an occurrence is due, Ward records one ordinary linked transfer: one `bank_transfers` row
  and two transactions, written by the same writer as a manual transfer. Ward never moves money
  at a bank and marks no settlement status.
- The **nominal date** identifies an occurrence. The pair is dated on the **effective date** (a
  weekend moves to the next Monday).
- Nothing is backfilled. Only a run late by at most 3 days still generates an occurrence.
- An external scheduler calls a protected, bounded [sweep](#sweep). Ward runs no timer, cron,
  queue or listener for it.
- Manual transfers, link / unlink and the Bill Calendar are unaffected.

Not covered: bank settlement or payment providers, provider-expense or credit-card accounts,
cross-owner and cross-currency schedules, paying bills, daily, weekly or custom cron schedules,
instalment counts and balance-based stops, notifications, automatic catch-up of missed periods,
and heuristic linking of manual transactions. Showing upcoming scheduled transfers before they
are generated is deferred ([#448](https://github.com/darthjee/ward/issues/448)).

> Folded from spec `docs/agents/specs/recurring-transfers/specs.md` by #428.

## Model

Two tables, created by the additive migration `bank-create-transfer-schedules` (no column on an
existing table, no backfill; `down` drops both and keeps the generated pairs). Their entities are
registered by the resident routes module; all logic stays in the lazy `BankModule`.

### `bank_transfer_schedules`

| Column | Notes |
|---|---|
| `id` | Primary key |
| `source_account_id` / `destination_account_id` | Not null, FK `bank_accounts` `ON DELETE CASCADE` |
| `amount` | `BIGINT` minor units, `1` to 10¹³ |
| `currency` | ISO 4217 code of both accounts when the amount was last saved |
| `description` / `notes` | Nullable; at most 255 / 2000 characters |
| `frequency` | `monthly` or `yearly`, fixed at creation |
| `due_day` | 1 to 31 |
| `due_month` | 1 to 12 for `yearly`, `NULL` for `monthly` |
| `starts_on` / `ends_on` | `DATE`; `ends_on` nullable, not before `starts_on` |
| `eligible_from` | `DATE`, server-managed floor of nominal dates. Never exposed |
| `status` | `active`, `paused` or `stopped` |
| `last_swept_on` | `DATE`, nullable, sweep cursor. Never exposed |
| `created_at`, `updated_at` | |

- Indexes: `(status, last_swept_on, id)` for the sweep, and one on each account column.
- **No owner columns.** A schedule is a child record: it inherits the owner through its source
  account, per the [ownership contract](../bank.md#bank-ownership-contract). The service
  guarantees both accounts have that one owner; owner-scoped queries join the source account.
- The application validates values and accounts; there is no check constraint.
- `currency` exists because an account's currency may change while it has no transactions, which
  would silently change the meaning of `amount`.

### `bank_transfer_occurrences`

One row per nominal date that reached a recorded outcome. Future occurrences are not pre-created.

| Column | Notes |
|---|---|
| `id` | Primary key |
| `schedule_id` | Not null, FK `bank_transfer_schedules` `ON DELETE CASCADE` |
| `nominal_date` / `effective_date` | `DATE`, not null |
| `period_key` | `YYYY-MM` (monthly) or `YYYY` (yearly), from the nominal date |
| `state` | `generated`, `skipped`, `suppressed` or `failed` |
| `reason` | Nullable code, see below |
| `attempt_count` | Failed attempts; `0` unless the row was ever `failed` |
| `failed_on` | `DATE` (UTC) of the last failed attempt, nullable |
| `transfer_id` | Nullable, unique, FK `bank_transfers` `ON DELETE SET NULL` |
| `created_at`, `updated_at` | |

- Unique `(schedule_id, nominal_date)` and unique `(schedule_id, period_key)`.
- `ON DELETE SET NULL` leaves delete-both and unlink unchanged: the row stays `generated` with no
  `transfer_id`, so it is never generated again.

| `state` | Meaning | `reason` | Final |
|---|---|---|---|
| `generated` | A pair was written | `NULL` | yes |
| `skipped` | The user skipped it | `NULL` | until unskipped |
| `suppressed` | An account could not be used when it was due | `account_archived`, `account_unavailable`, `currency_mismatch` | yes |
| `failed` | The write failed unexpectedly | `write_failed` | after 3 attempts, or once outside the late window |

> Folded from spec `docs/agents/specs/recurring-transfers/specs.md` by #428.

## Recurrence

All dates are `YYYY-MM-DD` calendar dates and "today" is the UTC date. The date rules are those
of the [Calendar recurrence](bills/calendar.md#recurrence), reusing the helpers of
`backend/src/bank/occurrence-generator.ts`:

- **Monthly** repeats on `due_day`, clamped to the month's last day.
- **Yearly** repeats on `due_month` / `due_day`; 29 February becomes 28 February in non-leap
  years.
- **Nominal date**: after the clamp, before the weekend shift. It identifies the occurrence.
- **Effective date**: a Saturday or Sunday moves to the following Monday. No holidays. Both
  transactions of the pair are dated on it.

### Eligibility

Let `floor = max(starts_on, eligible_from)`. An occurrence is **due** when all hold:

1. The schedule is `active`.
2. `effective <= today`: a pair is never dated in the future.
3. `effective >= today - 3` (the **late window**).
4. `nominal >= floor`.
5. `ends_on` is `NULL`, or `nominal <= ends_on`.
6. No occurrence row holds its period, except a `failed` row that may be [retried](#retries).

`eligible_from` is set to today when the schedule is created, when it is resumed, and when
`due_day`, `due_month` or `starts_on` actually changes. So nothing with a nominal date before
creation or before a recurrence edit is ever generated, and resuming backfills nothing. Editing
accounts, amount, texts or `ends_on` does not move the floor.

### Missed sweeps

A sweep up to 3 days after the effective date still generates the pair, dated on the effective
date, which covers a failed daily run and a weekend outage. Anything older is never generated and
leaves no row: there is no catch-up and no manual "generate" action (the user records a manual
transfer). At most one occurrence of a schedule is due in one window. Accounts and fields are
judged as they are **when the sweep runs**.

### One pair per period

- `period_key` is the nominal month (`monthly`) or year (`yearly`). Its unique key allows at most
  one row, and so one pair, per period, whatever `due_day` or `due_month` become. This is why
  `frequency` cannot change: monthly and yearly periods are not comparable.
- A period holding a `generated`, `skipped` or `suppressed` row is closed, also after the pair is
  deleted or unlinked.

### Next occurrence

Responses derive `next_occurrence`, never stored: the earliest occurrence of an `active` schedule
meeting conditions 3 to 6 (it may be today or up to 3 days old, meaning not yet swept). It is
`null` for `paused` and `stopped` schedules and past `ends_on`.

> Folded from spec `docs/agents/specs/recurring-transfers/specs.md` by #428.

## Lifecycle

| Status | Sweep | Allowed actions |
|---|---|---|
| `active` | Generates due occurrences | edit, pause, stop, skip, unskip, delete |
| `paused` | Ignored | edit, resume, stop, skip, unskip, delete |
| `stopped` | Ignored; terminal (the archived state) | delete |

- Create makes an `active` schedule.
- Pausing a paused schedule, resuming an active one and stopping a stopped one succeed and change
  nothing (`eligible_from` does not move). Any other action on a `stopped` schedule is
  `409 SCHEDULE_STOPPED`.
- Passing `ends_on` changes no status; there is just no next occurrence.
- An edit changes only occurrences not yet recorded: generated pairs and occurrence rows are
  never rewritten or re-created. `frequency` and `status` are not editable by `PATCH`.
- An edit, a resume or an unskip clears `last_swept_on`, so a later sweep of the same day sees
  the change.

### Skip

- Skip records one nominal occurrence as `skipped`; it is never generated. The date must be a
  nominal occurrence on or after the floor, not after `ends_on`, with an effective date on or
  after `today - 3`, and at most 366 days ahead.
- Skipping a period that holds a `failed` row turns that row into `skipped`. A period holding any
  other row cannot be skipped; skipping the same date again changes nothing.
- **Unskip** deletes the `skipped` row, only while its nominal date is today or later, so it never
  causes a late pair.

### Delete

Delete removes the schedule and its occurrence rows. Generated pairs stay as ordinary linked
transfers and lose the schedule marker. A new schedule with the same fields is a new identity
whose floor is its creation date, so a user who recreates a schedule on the due date may get a
second pair; the create form does not try to detect it.

### Account changes

Evaluated by the sweep under the account locks:

| Condition when due | Result |
|---|---|
| Source or destination archived | `suppressed`, `account_archived` |
| An account missing, of another owner, not `regular` / `debt` / `investment`, or both the same | `suppressed`, `account_unavailable` |
| Either account's currency differs from the schedule's `currency` | `suppressed`, `currency_mismatch` |

- A suppressed occurrence is consumed: unarchiving never writes a late pair. The schedule stays
  `active`, and the following periods are generated once the account is usable again.
- Archiving an account changes no schedule row, so an archive and unarchive with no sweep in
  between has no effect.
- Re-saving the amount (`PATCH`) refreshes `currency`.
- Deleting an account (only possible with no transactions) deletes the schedules that use it.
- Moving an account between owners ([#93](https://github.com/darthjee/ward/issues/93)) must block
  the move while a schedule uses the account, or stop and detach those schedules. Until then the
  owner check above is the guard.

### Generated pairs

A generated pair is an ordinary manual transfer; nothing in it depends on the schedule
afterwards. See [Transfers → Scheduled transfers](transfers.md#scheduled-transfers).

> Folded from spec `docs/agents/specs/recurring-transfers/specs.md` by #428.

## Sweep

`POST /bank/transfer-schedules/sweep.json`
([route](../../backend/routes/bank/transfer-schedules.md#sweep)) is the only thing that generates
pairs.

### Batching

One call:

1. Takes up to **100** `active` schedules with `last_swept_on` null or before today, ordered by
   `(last_swept_on, id)`, nulls first. It never loads all schedules.
2. Handles them one at a time; each has at most one due occurrence.
3. Stops starting schedules after **60 seconds**.
4. Sets `last_swept_on = today` on each schedule handled, whether it generated, suppressed,
   failed or had nothing due. The mark is written under the schedule lock, so a concurrent edit
   that cleared it is not overwritten.
5. Returns `has_more: true` while unswept `active` schedules remain.

### One occurrence

One database transaction per schedule:

1. Lock the schedule row `FOR UPDATE`. Gone, not `active` or already swept today: nothing to do.
2. Compute the due occurrence from the locked fields. None: mark and commit.
3. Lock the occurrence row of that period, if any. A final row: mark and commit.
4. Take the owner from the source account, share-lock both accounts in ascending id order and
   apply [Account changes](#account-changes).
5. Write the transfer row and both transactions through the shared `TransferWriter`.
6. Insert (or update a `failed`) occurrence row with the `transfer_id`.
7. Mark the schedule and commit.

- **Crash safety:** the schedule lock is the claim, and pair and occurrence commit together or not
  at all. There is no `generating` state, lease or reconciliation step.
- **Concurrency:** a second sweep, or an edit, pause, skip or delete, waits on the schedule lock
  and then sees the committed state. The two unique keys are the backstop: a duplicate rolls back
  the whole transaction, pair included, and counts as already done. Schedule writes also lock the
  schedule row first, then the accounts.
- A deadlock or lock timeout records no attempt and leaves the schedule unmarked, so a following
  call retries it.
- **One writer:** the sweep writes pairs only through `TransferWriter`, passing the amount, the
  effective date, the schedule's `description` (absent gives the usual "Transfer to / from
  <name>" labels with current names) and `notes`. Rules added to the writer apply to scheduled
  pairs too.

### Retries

- An unexpected error rolls the transaction back. A second short transaction locks the schedule
  and, unless the period now holds a non-`failed` row, upserts the row as `failed`
  (`write_failed`), increments `attempt_count`, sets `failed_on` and marks the schedule.
- A `failed` row is retried only on a later UTC day, while still due, with fewer than **3**
  attempts. A success changes it to `generated` and clears `reason`.
- Every update of a `failed` row (success, new failure, suppression or skip) takes the current
  nominal and effective dates of that period. `attempt_count` is kept, so the limit is per period.
- One schedule's error never stops the sweep or fails the response. If even recording the failure
  fails, the schedule stays unmarked and the sweep goes on.

> Folded from spec `docs/agents/specs/recurring-transfers/specs.md` by #428.

## Security and operations

### Ownership and roles

- A schedule belongs to its source account's owner, and both accounts have that owner. Every
  schedule and occurrence query is owner-scoped through the source account; the owner comes from
  the route, never from a body.
- A foreign or unknown account id in a body gives the uniform `422 ACCOUNT_NOT_FOUND`; a foreign
  schedule id gives the uniform `404`. Neither reveals that the record exists.
- Personal: owner only. Organization: every member reads; `user` creates, edits, pauses, resumes,
  stops and skips; `admin` deletes and unskips. A global admin who is not a member sees nothing.
- A schedule keeps running when the member who created it leaves or loses the role: it belongs to
  the organization. No authorship is stored
  ([#95](https://github.com/darthjee/ward/issues/95)).
- The sweep acts for no user: it takes each owner from the database and passes no role.

### Privacy and secret

- Accounts, amounts, descriptions and notes are financial data, and bodies are never logged. The
  sweep's response and logs hold counts, internal ids and fixed codes only.
- The sweep is protected by `WARD_TRANSFER_SWEEP_SECRET`
  (see [environment variables](../../environment-variables.md#1-backend-application-runtime)). With it unset,
  schedules can still be managed but nothing is generated; the API does not expose whether the
  sweep is on.

### Operations and caching

- The external caller is described in
  [Deployment → Scheduled transfer scheduler](../../deployment.md#scheduled-transfer-scheduler);
  cache classes and invalidation in
  [Caching](../../architecture/caching.md#scheduled-transfers). No proxy rule, Navi entry, queue,
  worker or timer exists for schedules.
- **Memory (512 MB host):** everything is lazy in `BankModule`; the resident parts are two
  entities, two thin controllers, the guard and its config. The sweep holds at most 100 schedule
  rows and works on one at a time. Lists are paged at 50, with account and period rows read in
  batched queries.

> Folded from spec `docs/agents/specs/recurring-transfers/specs.md` by #428.
