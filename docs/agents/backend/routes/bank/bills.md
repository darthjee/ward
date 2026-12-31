# Routes — Bank → Bills

[Routes — Bank](../bank.md) holds the base paths, shared rules and minimum role.

Served by `CalendarController`, `BillsController` and `BillPaymentsController`, delegating to
the lazy `CalendarService`, `BillService`, `BillPaymentService` and `BillHistoryService`; the
rules are in [Bank — Bills](../../../modules/bank/bills.md). Occurrences are computed in memory per request
(pure `occurrence-generator.ts`: monthly / yearly, `bills_from` start, clamp to the month's last
day, Saturday / Sunday → Monday); nothing is generated ahead of time. Tables:
`bank_provider_bills` (here, the one-off bills) and `bank_bill_payments`.

| Method | Route | Body | Success | Errors | Cache class |
|---|---|---|---|---|---|
| GET | `<base>/bills.json?provider_account_id=&page=` | — | `200 { bills, pagination }` | `400` invalid `page` / malformed filter | `user-scoped` |
| POST | `<base>/bills.json` | bill body | `201` bill | `400`; `422 ACCOUNT_NOT_FOUND` / `CURRENCY_MISMATCH` | `never` |
| GET | `<base>/bills/:id.json` | — | `200` bill | `404` (also when the provider is archived) | `user-scoped` |
| PATCH | `<base>/bills/:id.json` | bill body, all optional | `200` bill | `400`; `404` (also when the provider is archived); `422`; `409 BILL_PAID` (provider change on a paid bill) | `never` |
| DELETE | `<base>/bills/:id.json` | — | `204` (an unpaid / skipped bill goes with its payment row) | `404` (also when the provider is archived); `409 BILL_PAID` | `never` |
| POST | `<base>/accounts/:accountId/occurrences/:dueDate/payment.json` | payment body | `201` occurrence | `404`; `400`; `422`; `409 OCCURRENCE_ALREADY_PAID` | `never` |
| DELETE | `<base>/accounts/:accountId/occurrences/:dueDate/payment.json` | — | `204` | `404`; `409 ACCOUNT_ARCHIVED` | `never` |
| POST | `<base>/bills/:id/payment.json` | payment body | `201` occurrence (`kind: bill`) | `404`; `400`; `422`; `409 OCCURRENCE_ALREADY_PAID` | `never` |
| DELETE | `<base>/bills/:id/payment.json` | — | `204` | `404`; `409 ACCOUNT_ARCHIVED` | `never` |
| GET | `<base>/accounts/:accountId/bill-payments.json?page=` | — | `200 { payments, pagination }` | `400` invalid `page`; `404` (also for regular / investment / provider accounts) | `user-scoped` |

The account-level `occurrences/:dueDate/payment.json` and `bill-payments.json` routes serve
**debt and credit-card accounts only**: a `provider_expense` account answers the same uniform `404`
as an unknown or foreign account. Providers are paid and listed per bill via
`<base>/provider-bills/:id/occurrences/:dueDate/payment.json` and
`<base>/provider-bills/:id/bill-payments.json` (see [Provider bills](provider-bills.md)). The
`bills.json` and `bills/:id/payment.json` routes remain as the one-off compatibility projection
(they filter `kind = 'one_off'` and keep `amount`).

## Bills

Bill body (`@StrictBody()`): `provider_account_id` (a `provider_expense` account), `paying_account_id`
(a `regular`, non-archived account of the provider's currency; `null` allowed on PATCH),
`due_date` (any date, no weekend shift), `amount` (> 0, provider's currency), `description`
(trimmed, at most 255), `notes` (at most 2000, nullable). All required on create except
`notes`. A bad account id in the body → `422 ACCOUNT_NOT_FOUND` (archived providers
included); a currency mismatch → `422 CURRENCY_MISMATCH`.

Bill response: `{ id, provider_account: { id, name }, paying_account: { id, name } | null,
due_date, amount, currency, description, notes, payment | null, created_at, updated_at }`.

- **List** — newest `due_date` first, then `id`; ledger `pagination` block (50 per page). The
  optional `provider_account_id` filter answers an empty list for an unknown, foreign or
  non-provider id (never `404`).
- **PATCH with a payment** — a provider change on a `paid` bill → `409 BILL_PAID`; otherwise
  the payment row follows the bill (source account and due date) in the same DB transaction. A
  provider change re-checks the paying account's currency and rescales the amount (`400` when
  it cannot be represented).

## Pay, skip and undo

Payment body (`@StrictBody()`): `status` (`paid` | `skipped`); for `paid` also `paid_on`
(at most UTC today + 1 day), `amount` (> 0), `paying_account_id` and `record_charge`
(providers and one-offs only, default `true`). Any extra field on a skip, or `record_charge` on
a debt or card → `400`. Check order: path `404`, body `400`, paying account `422`, then `409`.

- `:dueDate` is the **nominal** date (`YYYY-MM-DD`). A date that is not an occurrence
  (off-schedule, before `bills_from`, hidden or archived account) or, on the account-level
  route, an account that is neither a debt nor a card (providers included) → `404`.
- **Card statements** — `:dueDate` must be the due date of a **closed** statement of the active
  cycle that owes money or already has a payment row (a duplicate is a `409`); otherwise `404`
  (see [Statements as bills](../../../modules/bank/credit-card.md#statements-as-bills)). The
  `201` carries `kind: credit_card` and the amount expected before the payment. No charge is
  written.
- **`paid`** writes the `bank_bill_payments` row plus a payment (+) on the source account, a
  withdrawal (−) on the paying account and, with `record_charge`, an unsent charge (−) on the
  provider (it feeds the accountant hand-off), all dated `paid_on`, described
  `"<bill description | account name> — <nominal date>"` (label truncated so the total stays
  ≤ 255), in **one DB transaction**. **`skipped`** writes only the row.
- **Undo** — `204`; deletes the linked transactions that still exist (a charge already sent to
  the accountant included) and the row, in one DB transaction. No payment → `404`. A `paid`
  payment whose source or paying account is archived → `409 ACCOUNT_ARCHIVED`; a skip on an
  archived source, or a one-off whose provider is archived → `404`. A linked payment,
  withdrawal or charge transaction cleared by a finished statement → `409 TRANSACTION_CLEARED`
  (see [Reconciliation locks on existing routes](reconciliations.md#reconciliation-locks-on-existing-routes)). Undo looks the row up with
  no schedule check, so off-schedule payments can be undone.

## Bill history

`bill-payments.json` lists the payment rows of a debt or card account (per bill for providers, see
[Provider bills](provider-bills.md)), newest `due_date` first, then `id`, with the ledger
`pagination` block:

```json
{
  "payments": [ { "id": 4, "status": "paid", "paid_on": "2026-11-09", "amount": "149.90",
                  "paying_account": { "id": 3, "name": "Nubank" }, "due_date": "2026-11-08",
                  "bill": null, "source_bill": null, "off_schedule": false } ],
  "pagination": { "page": 1, "per_page": 50, "total_pages": 1, "total_count": 1 }
}
```

`off_schedule` is `true` when `due_date` is not a nominal occurrence of the account's current
schedule pattern (`due_day`, `due_month`, frequency, `bills_from`, and `closing_day` for a card;
archived and `show_in_calendar` are ignored). An archived account's history stays readable.
