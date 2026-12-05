# Bank — Bills → Provider bills

Part of [Bank — Bills](../bills.md). The stored `ProviderBill` entity, its kinds, the schedule fields and the
`bills.json` one-off compatibility projection.

## Provider bills

Entity `ProviderBill`, table `bank_provider_bills` (renamed from `bank_bills`, so one-off ids
survived). One row per charge; many rows per provider. Managed through the provider-bills routes
([Routes — Bank → Provider bills](../../../backend/routes/bank/provider-bills.md)).

| Column | Type | Null | Notes |
|---|---|---|---|
| `id` | int PK | no | |
| `provider_account_id` | int | no | Real FK to `bank_accounts`, `ON DELETE CASCADE`. **No owner column**: the owner is the provider account's |
| `kind` | varchar(16) | no | `recurring` or `one_off`; immutable (see [Kinds](#kinds)) |
| `description` | varchar(255) | no | Required on both kinds; trimmed |
| `paying_account_id` | int | yes | Per-bill **default paying account**: a non-archived `regular` account of the provider's owner and currency; FK, `ON DELETE SET NULL` |
| `expected_amount` | bigint | yes | Minor units of the provider's currency, `> 0` when set |
| `notes` | text | yes | At most 2000 characters; never exposed in occurrence payloads |
| `charge_frequency`, `due_day`, `due_month`, `bills_from`, `show_in_calendar` | | yes | The recurring group (see [Schedule fields](#schedule-fields)) |
| `due_date` | date | yes | The one-off group |
| `created_at`, `updated_at` | datetime | no | |

- **Description uniqueness** — unique per provider **among recurring bills only**,
  case- and accent-insensitive (`"Água"` = `"agua"`), via the **virtual** generated column
  `recurring_description = IF(kind = 'recurring', description, NULL)` and
  `UNIQUE (provider_account_id, recurring_description)`; the column is not mapped by the
  entity. Violation → `409 PROVIDER_BILL_NAME_TAKEN`. One-off descriptions may repeat, and a
  one-off may share a description with a recurring bill.
- **Cap** — at most **50 recurring bills per provider** → `409 PROVIDER_BILL_LIMIT`, counted
  and inserted in one transaction under a lock on the provider row. One-offs are uncapped; the
  list is paginated.
- **Indexes** — `(provider_account_id, kind, description)` serves the list, the calendar source
  query and the uniqueness lookup; `(provider_account_id, due_date)` serves one-offs; history by
  bill uses the `bank_bill_payments.provider_bill_id` FK index.
- **The ledger is unchanged** — a provider keeps one ledger and one balance; a charge or payment
  is a plain `Transaction` on the provider account and **nothing links a transaction to a
  bill** (the bill is a schedule, not a sub-ledger). A per-transaction link is the
  *Per-transaction bill link* epic ([#140](https://github.com/darthjee/ward/issues/140)).

Edge cases:

- **Provider archived** — its bills leave the Calendar; the list, the single `GET` and the
  per-bill history stay readable; create (`409 ACCOUNT_ARCHIVED`), `PATCH`, `DELETE` and pay /
  skip (uniform `404`) are refused. They return on unarchive.
- **Provider deleted** — bills cascade, and their payment rows cascade through the bill.
- **Currency change on the provider** (only before any transaction) — rescales every bill's
  `expected_amount` in one transaction with row locks; an amount not representable in the new
  exponent → `400` and the whole PATCH fails.
- **`show_in_calendar: false`** — no occurrence, but the bill stays editable and keeps its
  history.
- **Renaming a recurring bill** — only labels change; payment identity is `provider_bill_id`, so
  history is kept.
- **No per-bill archiving** — `ProviderBill` has no `archived` column; a bill leaves the list
  and Calendar only with its provider. To stop one bill, delete it (when it has no paid payment)
  or set `show_in_calendar: false`; the add / edit form says so. Archiving one bill is the
  *Archive an individual provider bill* epic ([#141](https://github.com/darthjee/ward/issues/141)).

### Kinds

- `recurring` bills produce derived occurrences through `occurrence-generator.ts` (one schedule
  per recurring bill).
- `one_off` bills produce exactly one occurrence, on `due_date` (no weekend shift).
- **`kind` is immutable** — a `PATCH` sending a different value → `409
  PROVIDER_BILL_KIND_LOCKED`. Converting means delete + create.
- **Provider lock** — `provider_account_id` is immutable on recurring bills → `409
  PROVIDER_BILL_PROVIDER_LOCKED`, checked **before** resolving any target provider (no probing
  through 404-vs-409). A one-off may move to another provider of the same owner unless paid
  (`409 PROVIDER_BILL_PAID`); the target must be active (`409 ACCOUNT_ARCHIVED`) and of the same
  currency (`422 CURRENCY_MISMATCH`). Its skipped payment row follows it.
- **Delete** — `409 PROVIDER_BILL_PAID` when any payment row is `paid`; otherwise the bill goes
  with its skipped rows.

Validation runs on the **merged state** (stored row plus the patch); `null` clears a field and
an absent field leaves it unchanged. A violation, or a field of the other group, → `400`, never
silently ignored:

| Column | `recurring` | `one_off` |
|---|---|---|
| `description` | required | required |
| `expected_amount` | optional (`> 0` when set) | **required** (`> 0`) |
| `paying_account_id` | optional | optional |
| `notes` | optional | optional |
| `charge_frequency` | required, default `monthly` | must be `null` |
| `due_day` | required (1–31) | must be `null` |
| `due_month` | required only when `yearly`, otherwise `null` | must be `null` |
| `bills_from` | required, default UTC today | must be `null` |
| `show_in_calendar` | required, default `true` | must be `null` |
| `due_date` | must be `null` | required |

A recurring bill without `expected_amount` still shows in the Calendar; its Pay dialog then
requires an explicit amount.

## Schedule fields

A schedule lives in two places:

- **Recurring provider bills** — `expected_amount`, `charge_frequency`, `due_day`,
  `due_month`, `bills_from`, `show_in_calendar` and the per-bill `paying_account_id` (see
  [Provider bills](#provider-bills)). The provider itself carries no schedule, and there
  is no provider-level default paying account: one default could not serve bills with different
  paying accounts.
- **Debt accounts** — the instalment, frequency, `dueDay` and `dueMonth` on the debt, plus three
  fields on `bank_debt_details` (migration `20261108120022-bank-add-schedule-fields.ts`):

| Field | Type | Notes |
|---|---|---|
| `billsFrom` | `DATE`, nullable | Start of the schedule: the first occurrence is the first due date **on or after** it. Editable |
| `showInCalendar` | boolean, not null, default `true` | `false` → the account never produces occurrences |
| `payingAccountId` | nullable, FK → `bank_accounts`, `ON DELETE SET NULL` | **Default paying account**: a `regular`, non-archived account of the same owner and currency; pre-fills the Pay dialog |

- In the API they travel in the `debt` object: the request takes
  `bills_from`, `show_in_calendar` and `paying_account_id`; the response returns `bills_from`,
  `show_in_calendar` and `paying_account: { id, name } | null` (never the raw id).
- Setting `dueDay` for the first time while `billsFrom` is `null` and not sent sets `billsFrom`
  to UTC today. Clearing `dueDay` **keeps** `billsFrom`, so re-enabling the schedule does not
  resurrect old occurrences as overdue.
- A bad `paying_account_id` → 422 (see [Validation](payments.md#validation)). A currency-changing account
  PATCH re-checks a stored default (422 `CURRENCY_MISMATCH` when it no longer matches).
- The migration backfilled `bills_from` = the migration date for accounts that already had a
  `due_day`, so existing schedules appeared without a phantom overdue backlog. Payments of
  providers that had no schedule were backfilled onto **hidden** recurring bills
  (`show_in_calendar = false`) until a schedule is set.

## One-off bills

The `one_off` kind. Besides the provider-bills routes, the older `bills.json` routes remain a
**compatibility projection** that only sees one-offs (a recurring bill id answers 404, a
recurring field in the body → 400) and keeps the API field `amount`, mapped to
`expected_amount`:

| Field | Required | Notes |
|---|---|---|
| `providerAccountId` | yes | A `provider_expense` account of the active owner; FK, `ON DELETE CASCADE` |
| `payingAccountId` | yes on create (`bills.json`) | A `regular`, non-archived account of the same owner and the provider's currency; FK, `ON DELETE SET NULL` (then the Pay dialog requires a choice) |
| `dueDate` | yes | `DATE`, any date (an already overdue bill can be entered); **no weekend shift** |
| `amount` | yes | `BIGINT` minor units, > 0, in the provider's currency, within the amount bound |
| `description` | yes | Trimmed, at most 255 characters |
| `notes` | no | At most 2000 characters |

- Changing the provider re-checks the paying account's currency (422) and rescales the stored
  amount into the new currency's exponent (400 when it can't be represented).
- **Editing a bill with a payment row** — changing the provider of a `paid` bill → 409
  `BILL_PAID` on `bills.json` (`PROVIDER_BILL_PAID` on the provider-bills route; undo first).
  Otherwise the payment row follows the bill (source account and due date) in the same DB
  transaction.
- **Deleting** a `paid` bill → 409 `BILL_PAID` (`PROVIDER_BILL_PAID`). An unpaid or skipped bill
  is deleted with its payment row.
- On `bills.json`, a bill whose provider is **archived** is hidden: it leaves the list, and
  `GET`, `PATCH` and `DELETE` on it answer 404 (the provider-bills `GET` still reads it). It
  comes back on unarchive. An archived provider in a bill body → 422 `ACCOUNT_NOT_FOUND`.

