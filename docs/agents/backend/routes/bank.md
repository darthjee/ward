# Routes — Bank

Routes of the lazy `bank` module (`backend/src/bank/`), served by thin resident
controllers: `AccountsController`, `TransactionsController`, `TransfersController`,
`TransferLinksController`, `TransferSchedulesController`, `SettingsController`,
`AccountantController`, `CalendarController`, `BillsController`, `BillPaymentsController`,
`ProviderBillsController`, `ProviderBillPaymentsController`, `ReconciliationsController` and
`CategoriesController`. Each is
declared with `@OwnerScopedController('bank')`, so every route is mounted under **both** base
paths (the external `/api` prefix is added by the proxy):

- **`<base>`** — `/bank` (personal: the owner is the JWT user) or `/orgs/:orgId/bank`
  (organization: the owner is `:orgId`, after `OwnerContextGuard`'s membership check).

The controllers parse the ids, load the lazy `BankModule` on the first bank request
(`BankModuleLoader` → `LazyModuleLoaderService#loadOnFirstRequest()`) and delegate to its
`AccountService` / `TransactionService` / `TransferService` / `AccountantService` / `CalendarService` /
`BillService` / `BillPaymentService` / `BillHistoryService` / `ProviderBillService` /
`ProviderBillPaymentService` / `ReconciliationService` / `CategoryService` /
`TransferScheduleService` / `TransferScheduleLifecycleService` / `TransferOccurrenceService` (provider bills resolve owner-scoped through
`ProviderBillResolver`; default paying accounts go through `PayingAccountResolver`). `settings.json` reads the
resident `BANK_CONFIG` and does not load the module. The rules behind these routes (ownership,
ledger, currency, account types, the accountant hand-off, bills) are in the
[Bank module](../../modules/bank.md) and its `modules/bank/` pages; this page is the
per-endpoint reference.

> Folded from spec `docs/agents/specs/recurring-transfers/specs.md` by #428.

## Shared rules

- **JWT-protected** (no `@Public()`), `.json` suffix, `snake_case` bodies.
- **Owner from the route only** — bodies are read only through `@StrictBody()`, so unknown
  fields, owner fields (`user_id`, `organization_id`, `userId`, `organizationId`), ids
  (`account_id`, `accountId`) and computed fields (`balance`) answer `400 VALIDATION_FAILED`.
  Responses never contain owner fields.
- **404 before 403** — every miss answers the same body
  (`{ error: { code: 'NOT_FOUND', message: 'Not Found' }, statusCode: 404, timestamp }`): an
  unknown or non-numeric id (ids go through `parseId`, never `ParseIntPipe`), another user's
  personal account, another organization's account, the wrong context (an organization account
  on a personal route, or the reverse), a transaction of another account, a non-member `:orgId`,
  and a global admin who is not a member (no admin bypass). A **member whose role is too low**
  gets the uniform `403` (`{ error: { code: 'FORBIDDEN', message: 'Forbidden' }, statusCode:
  403, timestamp }`), only after the membership is resolved, so a `403` never discloses anything
  to a non-member. See [Minimum role](#minimum-role).
- **Caching** — `GET` routes are `user-scoped` (`X-Cache-Allow: true`,
  `Cache-Control: private, no-store`; cached per caller by the proxy); writes are `never` (`X-Skip-Cache: true`,
  `Cache-Control: no-store`). None goes into Navi's warm-up.
- **Amounts** are decimal strings in the account currency's exponent (BRL/USD 2, JPY 0,
  BHD 3; e.g. `"-1234.56"`, `"500"`), stored as `BIGINT` minor units. More decimals than the
  currency allows, or `|amount|` over 10¹³ minor units → `400`.
- **Dates** are `YYYY-MM-DD`, never after UTC today + 1 day.
- **Bodies are never logged** (only method, route and status).

## Minimum role

Every write route declares its minimum organization role with `@MinOrgRole`, enforced by
`OwnerContextGuard` (see [Organizations → Roles](../../modules/auth/organizations.md#roles)).
The same rule applies under both base paths; the personal context counts as `owner`, so it
passes every check. Every `GET` is open to every member, and nothing needs `owner`.

| Method | Path (after `<base>/`) | Min role |
|---|---|---|
| POST | `accounts.json` | `admin` |
| POST | `categories.json`, `categories/:categoryId/archive.json`, `categories/:categoryId/unarchive.json` | `admin` |
| PATCH / DELETE | `categories/:categoryId.json` | `admin` |
| PATCH / DELETE | `accounts/:accountId.json` | `admin` |
| POST | `accounts/:accountId/archive.json`, `accounts/:accountId/unarchive.json` | `admin` |
| POST | `accounts/:accountId/transactions.json` | `user` |
| PATCH | `accounts/:accountId/transactions/:transactionId.json` | `user` (`admin` if payment-generated) |
| DELETE | `accounts/:accountId/transactions/:transactionId.json` | `admin` |
| POST | `accounts/:accountId/transfers.json` (create a transfer) | `user` |
| POST / DELETE | `accounts/:accountId/transactions/:transactionId/transfer.json` (link / unlink) | `user` |
| POST / PATCH | `bills.json`, `bills/:id.json` | `user` |
| DELETE | `bills/:id.json` | `admin` |
| POST | `accounts/:accountId/occurrences/:dueDate/payment.json`, `bills/:id/payment.json` | `user` |
| DELETE | `accounts/:accountId/occurrences/:dueDate/payment.json`, `bills/:id/payment.json` | `admin` |
| POST | `accounts/:accountId/provider-bills.json` | `user` |
| PATCH | `provider-bills/:id.json` | `user` |
| DELETE | `provider-bills/:id.json` | `admin` |
| POST | `provider-bills/:id/occurrences/:dueDate/payment.json` | `user` |
| DELETE | `provider-bills/:id/occurrences/:dueDate/payment.json` | `admin` |
| POST | `accountant/mark-sent.json`, `accountant/mark-unsent.json` | `user` |
| POST / PATCH | `accounts/:accountId/reconciliations.json`, `reconciliations/:id.json`, `reconciliations/:id/ticks.json` | `user` |
| POST | `accounts/:accountId/reconciliations/:id/finish.json` | `user` |
| POST | `transfer-schedules.json`, `transfer-schedules/:scheduleId/pause.json`, `…/resume.json`, `…/stop.json`, `…/occurrences/:nominalDate/skip.json` | `user` |
| PATCH | `transfer-schedules/:scheduleId.json` | `user` |
| DELETE | `transfer-schedules/:scheduleId.json`, `transfer-schedules/:scheduleId/occurrences/:nominalDate/skip.json` | `admin` |
| DELETE | `accounts/:accountId/reconciliations/:id.json` (cancel) | `admin` |
| POST | `accounts/:accountId/reconciliations/:id/undo.json` | `admin` |

The pattern: everyday writes (transactions, bills, pay / skip, accountant marks) need `user`;
every `DELETE` (undoing a payment included), every account-structure write and every category
write need `admin`.

> Folded from spec `docs/agents/specs/recurring-transfers/specs.md` by #428.

**Payment-generated transactions** — a `PATCH` on a transaction referenced by a bill payment
(its payment, withdrawal or charge transaction) needs `admin`. This depends on the record, so it
is checked in `TransactionService` (`PaymentGeneratedQuery`), not by the decorator, and answers
the same uniform `403`. The transaction responses and every ledger row expose the same
owner-scoped flag as `payment_generated`, so the frontend can hide Edit for a `user`; the `403`
stays the enforcement.

## Settings

| Method | Route | Success | Errors | Cache class |
|---|---|---|---|---|
| GET | `<base>/settings.json` | `200 { "default_currency": "BRL" }` from `BANK_DEFAULT_CURRENCY` (same value under both prefixes) | `404` non-member `:orgId` | `user-scoped` |

## Bill reminders

| Method | Route | Success | Errors | Cache class |
|---|---|---|---|---|
| GET | `<base>/reminders.json` | `200 { "enabled": false, "in_app_enabled": false, "lead_days": 3 }` | `404` under `/orgs/:orgId` | `user-scoped` |
| PATCH | `<base>/reminders.json` | `200`, same shape | `400 VALIDATION_FAILED`; `404` under `/orgs/:orgId` | `never` |
| GET | `<base>/reminder-notifications.json?page=` | `200`, list | `400 VALIDATION_FAILED`; `404` under `/orgs/:orgId` | `user-scoped` |
| PATCH | `<base>/reminder-notifications/:id.json` | `200`, the item | `400 VALIDATION_FAILED`; `404` | `never` |
| POST | `/bank/reminders/sweep.json` | `200 { "processed", "sent", "failed", "skipped_mail_disabled", "has_more", "in_app_created", "in_app_failed" }` | `404` missing, wrong or unset secret | `never` |

- Preferences are personal only: every organization caller gets the uniform `404`. A missing row
  reads with both channels disabled and a lead of `3`; reading creates nothing.
- PATCH (read with `@StrictBody()`) takes `enabled` (email, boolean), `in_app_enabled` (boolean)
  and/or `lead_days` (integer `3`, `7` or `14`; strings are rejected), at least one of them.
  Anything else, `null` or an empty body is `400 VALIDATION_FAILED`. Absent fields keep their
  stored value, or the default.
- PATCH creates the row if needed and makes the next sweep read the new preference. It declares
  `@MinOrgRole(OrgRole.USER)`, so under `/orgs/:orgId` a member passes the role guard and still
  gets the uniform `404`. A write invalidates the owner's `/bank` cache prefix.
- Responses carry no email, user id or delivery state.
- The sweep is served by `ReminderSweepController`, not an owner-scoped controller: it has no
  organization form, is `@Public()` behind the `X-Ward-Sweep-Secret` header, ignores the body and
  loads its own lazy `BankReminderSweepModule`. Its response holds counts only, it is not
  Navi-warmable. `sent` and `failed` count email, `in_app_created` and `in_app_failed` the inbox,
  and `skipped_mail_disabled` means only the email channel was skipped. It invalidates `/bank`
  only when `in_app_created` is above `0`. See [Bills → Reminders](../../modules/bank/bills.md#reminders).

The inbox routes are served by `ReminderNotificationsController`:

```json
{
  "notifications": [
    {
      "id": 12,
      "bill_name": "Internet",
      "account_name": "Acme",
      "nominal_date": "2027-01-10",
      "amount": "99.90",
      "currency": "BRL",
      "read": false
    }
  ],
  "pagination": { "page": 1, "per_page": 50, "total_pages": 1, "total_count": 1 }
}
```

- The list is newest first (`created_at`, then `id`, descending), read and unread together, 50 per
  page. `page` defaults to `1`; a value that is not a positive integer, a repeated `page` or an
  unknown parameter is `400 VALIDATION_FAILED`. A page past the end is an empty list. `amount` may
  be `null`.
- Marking read takes exactly `{ "read": true }`; anything else is `400 VALIDATION_FAILED`. It is
  idempotent (the first `read_at` is kept) and returns the item. A missing, malformed or another
  user's id is the same uniform `404`. It declares `@MinOrgRole(OrgRole.USER)` and invalidates the
  owner's `/bank` cache prefix.
- The owner comes from the JWT only, every organization caller gets the uniform `404`, and no
  route creates, edits the content of, or deletes an item. The inbox is readable whatever the
  preference or email state.

> Folded from spec `docs/agents/specs/bill-reminders/README.md` by #412.

> Folded from spec `docs/agents/specs/in-app-notification-center-delivery-of-bill-reminders/specs.md` by #452.

## Parts

Each part holds the endpoints of one controller (or a tightly coupled pair) and the response material that belongs to it. `settings.json` (`SettingsController`) stays here, under [Settings](#settings).

- [Accounts](bank/accounts.md) — `AccountsController`
- [Categories](bank/categories.md) — `CategoriesController`
- [Transactions](bank/transactions.md) — `TransactionsController`
- [Transfers](bank/transfers.md) — `TransfersController` (create) and `TransferLinksController` (link / unlink existing transactions)
- [Transfer schedules](bank/transfer-schedules.md) — `TransferSchedulesController` and `TransferScheduleSweepController`
- [Accountant hand-off](bank/accountant.md) — `AccountantController`
- [Calendar](bank/calendar.md) — `CalendarController`
- [Bills](bank/bills.md) — `BillsController` and `BillPaymentsController`
- [Provider bills](bank/provider-bills.md) — `ProviderBillsController` and `ProviderBillPaymentsController`
- [Reconciliations](bank/reconciliations.md) — `ReconciliationsController`

> Folded from spec `docs/agents/specs/recurring-transfers/specs.md` by #428.
