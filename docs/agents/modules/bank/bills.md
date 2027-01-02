# Bank — Bills

A **bill** is something to pay on a due date. Ward uses a **hybrid model**: a debt's bills are
derived from the debt account's own schedule, a [credit card](credit-card.md#statements-as-bills)'s
statements from its cycle and ledger, and a provider-expense account holds N stored
[provider bills](bills/provider-bills.md#provider-bills), each `recurring` (a schedule) or `one_off` (one due date). The
Calendar merges both. Part of the [Bank module](../bank.md); the
pages are in [ui/providers-and-bills.md](ui/providers-and-bills.md).

Endpoints: [Routes — Bank → Bills and calendar](../../backend/routes/bank/bills.md) ([calendar](../../backend/routes/bank/calendar.md))
and [Provider bills](../../backend/routes/bank/provider-bills.md).

## Scope

- **Debt schedules are derived, never stored.** A debt's **occurrences** are computed per
  request from the schedule the account already carries (instalment, frequency, `dueDay`,
  `dueMonth`) plus the [schedule fields](bills/provider-bills.md#schedule-fields). No copy, no sync.
- **Card statements are derived, never stored.** The dates come from the card's closing / due
  cycle and the amount from its ledger balance at closing; no statement or provider bill row
  exists. See [Statements as bills](credit-card.md#statements-as-bills).
- **Provider schedules are stored on recurring provider bills.** A provider (one tax id, one
  ledger) may hold **several recurring bills** (an ISP's internet, phone and mobile), each with
  its own schedule; their occurrences are computed per request from each bill.
- **Every bill belongs to an account** — there is no bill without a provider (or debt / card)
  account.
- **One-offs** are provider bills with `kind = one_off`, for what no schedule models (a yearly
  tax, a fine, a repair).
- Only `monthly` and `yearly` periods; other periods are decided against.
- **Auto-pay or payment execution is out of the product**: Ward records what happens, it never
  moves money.

Deferred: *Automatic bill import* (Open Finance, boleto reading;
[#103](https://github.com/darthjee/ward/issues/103)) and *Projected balance* using upcoming
bills ([#104](https://github.com/darthjee/ward/issues/104)). Categories on bills belong
to [#89](https://github.com/darthjee/ward/issues/89); receipts on paid bills to
[#96](https://github.com/darthjee/ward/issues/96).

## Parts

| Part | Concern |
|---|---|
| [Provider bills](bills/provider-bills.md) | The `ProviderBill` entity and `bank_provider_bills` columns, kinds and validation matrix, schedule fields, one-off bills (`bills.json` projection) |
| [Payments](bills/payments.md) | Paying, skipping and undoing, payment keys, validation, bill history |
| [Calendar](bills/calendar.md) | Recurrence rules and the occurrence shape (caps, `overdue.json`) |

## Transaction projection

The transactions a payment created expose their source bill or debt as a read-only `bill` value,
derived from the payment rows (see [Transactions → Bill link](transactions.md#bill-link)). Bill
and payment storage is unchanged: a bill stays a schedule, not a sub-ledger.

- The link follows the payment rows: undo removes it with the row, a rename shows the new
  `description`, and a schedule edit of a recurring bill or a debt keeps the paid rows' nominal
  `due_date`. A one-off bill's due date edit does move it, since the date is copied onto its
  payment row.
- It inherits the owner from the payment's source account, and a ProviderBill that does not
  belong to that account is never exposed (`bill: null`).

> Folded from spec `docs/agents/specs/per-transaction-bill-link/README.md` by #408.

## Reminders

A personal user can be reminded before an unpaid bill is due, through two channels: **email** and
an **in-app inbox** inside Ward. The inbox reaches the user even when email is disabled or failing.

- **Explicit, personal opt-in per channel.** Both are independent and disabled by default.
- **One lead window per user**: `3`, `7` or `14` days, default `3`, serving both channels.
- **One reminder per occurrence and channel**, judged on its **nominal** due date.
- **Channels are isolated.** A channel that is disabled, unavailable or failing never changes the
  other. With both on, each delivers on its own. In-app delivery needs no email address, approved
  recipient or mail configuration.
- **Organizations and their members get no reminders.**
- The existing Calendar logic is the only source of occurrences, and `MailService` the only
  email sender. Bank owns the three reminder tables; Auth supplies the recipient email through an
  exported service. In-app delivery calls neither Auth nor Mail.
- The inbox is specific to Bank bill reminders. It is not a notification platform.
- Out of scope: SMS, push and device registration, delivery history in the API or UI,
  user-created notifications, deleting, clearing, marking unread or marking all items, an unread
  counter or badge, automatic payment, per-bill choices or custom lead windows, cross-owner and
  card statement reminders, catch-up or backfill, and any event or listener that reminders depend
  on for correctness.

Which occurrences are reminded: [Calendar → Reminder eligibility](bills/calendar.md#reminder-eligibility).
Routes: [Routes — Bank → Bill reminders](../../backend/routes/bank.md#bill-reminders). Opt-in UI:
[My Account: Bill Reminders](../auth.md#my-account-bill-reminders). Inbox page:
[Bank UI → Reminder inbox](ui.md#reminder-inbox). Mail:
[Bill-reminder delivery](../mail.md#bill-reminder-delivery).

> Folded from spec `docs/agents/specs/in-app-notification-center-delivery-of-bill-reminders/specs.md` by #452.

### Preference and delivery model

`bank_reminder_preferences` holds at most one row per personal user:

| Column | Notes |
|---|---|
| `id` | Primary key |
| `user_id` | Logical Auth user id, unique, no FK |
| `enabled` | Boolean, the email channel |
| `in_app_enabled` | Boolean, not null, default `false`: the in-app channel |
| `lead_days` | `3`, `7` or `14` |
| `last_swept_at` | Nullable datetime, the sweep cursor; never exposed |
| `created_at`, `updated_at` | |

A missing row means `enabled: false`, `in_app_enabled: false`, `lead_days: 3`. Reading never
creates a row, disabling keeps `lead_days`, and writing one channel flag never changes the other.
`last_swept_at` is one cursor for both channels, and any preference write resets it. One index per
channel serves the sweep's selection by cursor.

`bank_reminder_deliveries` holds one row per occurrence that reminders tried to email:

| Column | Notes |
|---|---|
| `id` | Primary key |
| `user_id` | Logical user id, no FK |
| `kind` | `debt`, `provider_bill` or `bill` |
| `source_account_id` | Debt account, or provider account. Logical id |
| `source_bill_id` | Provider bill id (recurring or one-off). `0` for debts, never `NULL` |
| `nominal_date` | `YYYY-MM-DD` |
| `lead_days` | The preference's value when the row was created |
| `status` | `sending`, `sent` or `failed` |
| `attempt_count` | `1` on the first claim |
| `sending_started_at`, `sent_at`, `failed_at` | Nullable datetimes |
| `last_error_code` | Nullable: `recipient_unavailable`, `mail_failed` or `lease_expired` |
| `created_at`, `updated_at` | |

- The unique key is `(user_id, kind, source_account_id, source_bill_id, nominal_date,
  lead_days)`. `source_bill_id` is `NOT NULL` because MySQL treats `NULL` values in a unique key
  as distinct, which would allow duplicate debt rows.
- The **occurrence identity** is that key without `lead_days`. The claim looks the row up by
  identity, so changing the lead window never sends a second reminder.
- Renaming a bill keeps its identity. A changed due date, schedule date, provider or source is a
  new identity and can be reminded again; old rows are never rewritten or deleted.

`bank_reminder_notifications` holds the [inbox items](#in-app-inbox). A row **is** the in-app
delivery, so it has no status, attempt count or lease:

| Column | Notes |
|---|---|
| `id` | Primary key |
| `user_id` | Logical user id, no FK |
| `kind` | `debt`, `provider_bill` or `bill` |
| `source_account_id` | Logical id |
| `source_bill_id` | `0` for debts, never `NULL` |
| `nominal_date` | `YYYY-MM-DD` |
| `bill_name`, `account_name` | Snapshots |
| `amount` | Nullable decimal snapshot |
| `currency` | Snapshot |
| `read_at` | Nullable datetime; the only column written after the insert |
| `created_at` | |

- The database keeps the occurrence identity `(user_id, kind, source_account_id, source_bill_id,
  nominal_date)` unique. `lead_days` is not part of it. A second index, `(user_id, created_at,
  id)`, serves the list.
- The migration that added the channel is additive: the `in_app_enabled` column, its index and
  the new table. It creates no rows, opts nobody in and leaves delivery data untouched.

> Folded from spec `docs/agents/specs/in-app-notification-center-delivery-of-bill-reminders/specs.md` by #452.

### In-app inbox

An item is a **snapshot taken when it is delivered**:

| Shown | Source |
|---|---|
| Bill label | Provider bill description; for a debt, the account name |
| Account label | Provider or debt account name |
| Nominal due date | The occurrence |
| Amount | Expected amount, possibly not set (`null`) |
| Currency | The source account |

The page also links to the Bank calendar. An item holds no notes, tax ids, account numbers,
delivery or recipient data. Because it is a snapshot, reading needs no lookup of the source, so it
cannot fail or show anything foreign when the source is gone, and later changes never rewrite it.

| Case | Behaviour |
|---|---|
| Paid, skipped, archived or deleted before delivery | No item |
| The same, after delivery | The item stays, unchanged |
| Bill or account renamed | Same identity: no new item, old labels stay |
| Due date, schedule date, provider or source changed | New identity: may create a new item; the old one stays |
| Lead window changed, in-app re-enabled, or an item read | No second item |
| In-app disabled | No new items; existing ones stay listed and can be marked read |

- The inbox is readable whatever the preference or email state.
- `read_at` is user-facing state only and plays no part in delivery.
- Items are **kept indefinitely**: the row is the idempotency record. There is no delete, clear or
  pruning. A feature that removes an item from view must keep the row.

> Folded from spec `docs/agents/specs/in-app-notification-center-delivery-of-bill-reminders/specs.md` by #452.

### Sweep

An external scheduler calls the protected `POST /bank/reminders/sweep.json` once per UTC day
([deployment](../../deployment.md#bill-reminder-scheduler)). Ward runs no timer, cron or queue of
its own, and no event or listener. One call serves both channels:

1. Takes up to **100** preferences not yet swept today (never swept first, then the oldest) that
   have a channel to serve: in-app enabled, or email enabled while Mail is enabled. Owners go one
   at a time. With email disabled no delivery row is read or written, and email-only owners are
   neither selected nor marked.
2. Loads each owner's eligible occurrences once, runs the **in-app pass** over all of them, then
   the **email pass**, sending sequentially. A disabled or failing channel never changes the other.
3. Marks an owner as swept once every channel it has to serve has handled all its occurrences,
   whether the deliveries succeeded or not, and only if `enabled`, `in_app_enabled` and
   `lead_days` are still as read. An owner cut off by a limit stays unmarked.
4. Stops starting deliveries after **60 seconds**. Email stops after **500** attempts and in-app
   after its own **500** items (created or failed; skips do not count). A channel at its cap does
   not stop the other.

An error on one owner (for example the Calendar's occurrence cap) is logged, marks that owner as
swept and does not stop the sweep. A failure loading an owner's occurrences therefore affects both
channels. The response holds counts only: `sent` and `failed` are email,
`in_app_created` and `in_app_failed` are in-app, and `skipped_mail_disabled` means the email
channel was skipped. `has_more` is true while a preference with a channel to serve remains unswept
today.

Each in-app item is one short transaction: the preference row is locked (the same lock the email
claim takes), `in_app_enabled` and the lead window are rechecked, then the identity is looked up
and the item inserted with its [content snapshot](#in-app-inbox). An existing item, or a
duplicate-key error from a concurrent sweep, is a skip. The insert is the delivery, so there is no
duplicate window: a failed insert leaves no row, is counted and logged as
`in_app_delivery_failed` with the user id only, and does not stop the pass or the email pass.
There is no attempt cap or stored error; a later sweep tries again while the occurrence stays
eligible. The owner is still marked swept, so the retry is normally on a later UTC day, and an
occurrence due today may be missed. An email failure cannot undo a committed item.

Preference changes during a sweep: disabling in-app before the transaction takes the lock creates
no item, disabling after the commit cannot recall it, and enabling is served by a later call. If
email is enabled later the same day, an owner already swept for in-app gets email from the next
day.

Each send is claimed in a short transaction, committed **before** the send: the preference row is
locked and rechecked, then the delivery row is looked up by identity.

| Existing row | Action |
|---|---|
| none | Insert as `sending`, attempt 1 |
| `sent` | Skip, terminal |
| `failed`, fewer than 3 attempts, failed before today (UTC) | Claim again |
| `failed`, otherwise | Skip |
| `sending`, started less than 30 minutes ago | Skip, active lease |
| `sending`, older, fewer than 3 attempts | Reclaim |
| `sending`, older, 3 attempts | Set `failed` with `lease_expired`, skip |

The database is the only guard against concurrent sweeps: a duplicate-key error means another one
won. A failed send is retried on a later day, at most 3 attempts in all, while the occurrence
stays eligible. A crash after the mail left but before the row was updated can produce a second
email once the lease expires; this is accepted, as mail transports cannot give exactly-once
delivery.

> Folded from spec `docs/agents/specs/in-app-notification-center-delivery-of-bill-reminders/specs.md` by #452.

### Reminder ownership and security

- Only the personal owner is reminded. Organizations have no preference, rows or recipient, and
  every organization caller gets the uniform `404` on the preference and inbox routes.
- The preference and inbox routes take the owner from the JWT only; no request carries a user or
  owner id. The `PATCH` routes keep the CSRF guard and no inbox route is public. Another user's
  item answers the same `404` as a missing one.
- There is no SQL join or physical FK to Auth or provider-bill tables, and no owner column is
  added to them. Auth and Mail are reached by direct DI of their exported services.
- Bank's logs may hold user, delivery and notification ids, status and fixed error codes. Never a
  recipient email, message body, item content, amounts, mail credential, the sweep secret, bill
  names or notes, account numbers or tax ids.
- Caching: the preference and inbox `GET`s are `user-scoped`, their `PATCH`es are `never`, the
  sweep is `never` and invalidates `/bank` only when it created an in-app item
  ([Caching → Bill reminder sweep](../../architecture/caching.md#bill-reminder-sweep)). No public
  route and no Navi warm-up entry.

Deferred: [organization-member recipients](https://github.com/darthjee/ward/issues/432),
[per-bill choices and custom lead windows](https://github.com/darthjee/ward/issues/433) and a
[provider-internal scheduled worker](https://github.com/darthjee/ward/issues/435).

> Folded from spec `docs/agents/specs/bill-reminders/README.md` by #412.

> Folded from spec `docs/agents/specs/in-app-notification-center-delivery-of-bill-reminders/specs.md` by #452.

## Data sensitivity and ownership

On top of the [ownership contract](../bank.md#bank-ownership-contract):

1. Provider bills are **personal financial data**. A `ProviderBill` inherits its owner from its
   provider account; a payment row from its source account. No row stores an owner copy, and
   an owner / organization id is never taken from a request body.
2. **Same owner only** — the paying account must belong to the source account's owner. Paying
   an organization's bill from a personal account stays two manual transactions.
3. **The Calendar is per context** — Personal shows personal bills only, an organization only
   its own. One view across owners is the *Combined calendar across owners* epic
   ([#101](https://github.com/darthjee/ward/issues/101)).
4. **Personal context**: owner only; the global admin gets **no** access. **Organization
   context**: every member sees every bill of it; a `user` creates, edits, pays and skips;
   deleting a bill and undoing a payment need `admin` (see
   [Organizations → Roles](../auth/organizations.md#roles)); a too-low role gets the uniform
   `403`, only after the owner-scoped resolve. A non-member, including a global admin
   who is not a member, gets the uniform `404`.
5. Every `409` comes only **after** the owner-scoped resolve, so no code leaks the existence of a
   foreign record; the uniform `404` also covers a non-numeric id and a malformed `:dueDate`.
6. Responses carry no owner fields; accounts by id and name only.
7. Descriptions and notes are financial data; bodies are never logged.

## Owning module

- **`bank`** (lazy tier): bills load with the rest of the lazy module; no new module, no idle
  cost, no new dependency (the date maths is a small pure helper).
- **Paying a bill is an in-module service call** in one DB transaction: **no event** is emitted
  or consumed.
- **Performance** — occurrences are computed in memory per request with a few batched queries:
  the owner's scheduled debts and cards (details loaded in one batch), one grouped ledger query
  pricing every card statement, the recurring bills of the owner's non-archived providers in
  **one** query (`provider_account_id IN (…) AND kind = 'recurring'`, no N+1), the payments in
  the range and the one-off bills in the range. The
  366-day cap bounds the work. Overdue goes back to `billsFrom` and only grows with occurrences
  left open, which is fine at personal scale. Index `bank_bill_payments (source_account_id,
  due_date)`.
- A future **cross-module calendar** must read bank occurrences through an exported service or
  DI token, **never events** (lazy listeners can miss events, see
  [Modular Pattern](../../architecture/modular-pattern.md)): the *Cross-module calendar* epic
  ([#98](https://github.com/darthjee/ward/issues/98)). Reminders before a due date are described
  in [Reminders](#reminders).

## Edge cases

1. **Archived paying account** — can't be chosen for a new payment (422); if it is the stored
   default, the Pay dialog requires another choice. Existing payments are unaffected.
2. **Archived provider** — all its bills leave the Calendar, and come back on unarchive.
3. **Linked transaction edited or deleted by hand** — for a **linked pair** (payment-generated
   with a `transfer`), deleting either row is refused (409 `BILL_PAYMENT_TRANSACTION`, undo the
   payment instead) and an amount edit is mirrored on the other side and also updates the
   payment's `amount` (the charge never follows). Only unlinked legacy pairs (see the backfill in
   [Payments](bills/payments.md#paying-skipping-and-undoing)) and the charge keep the old
   behaviour: the payment row stays and undo removes only the transactions that still exist.
4. **Deleted paying account** — `ON DELETE SET NULL` on the default and on payment rows; the
   payment stays recorded.
5. **Deleted source account or bill** — its payment rows go with it (`ON DELETE CASCADE`). The
   account delete rule still applies (409 while it has transactions).

## Deferred

- Bill link for credit-card statement payments: see
  [Transactions → Deferred](transactions.md#deferred)
- Archive an individual provider bill: [#141](https://github.com/darthjee/ward/issues/141)
- Currency conversion (Calendar totals across currencies): [#88](https://github.com/darthjee/ward/issues/88)
- Cross-module calendar: [#98](https://github.com/darthjee/ward/issues/98)
- Business-day calendar for bills: [#100](https://github.com/darthjee/ward/issues/100)
- Combined calendar across owners: [#101](https://github.com/darthjee/ward/issues/101)
- Calendar feed (iCal / `.ics`): [#102](https://github.com/darthjee/ward/issues/102)
- Automatic bill import: [#103](https://github.com/darthjee/ward/issues/103)
- Projected balance: [#104](https://github.com/darthjee/ward/issues/104)
