# Routes — Bank → Provider bills

[Routes — Bank](../bank.md) holds the base paths, shared rules and minimum role.

Served by `ProviderBillsController` and `ProviderBillPaymentsController`, delegating to the lazy
`ProviderBillService`, `ProviderBillPaymentService` and `BillHistoryService`; bills resolve
through `ProviderBillResolver`. The rules (kinds, validation matrix, payment keys, ownership)
are in [Bank — Bills → Provider bills](../../../modules/bank/bills/provider-bills.md#provider-bills).

| Method | Route | Body | Success | Errors | Cache class |
|---|---|---|---|---|---|
| GET | `<base>/accounts/:accountId/provider-bills.json?kind=&page=` | — | `200 { provider_bills, pagination }` (archived provider allowed) | `400` invalid `page`; `404` | `user-scoped` |
| POST | `<base>/accounts/:accountId/provider-bills.json` | create body | `201` provider bill | `400`; `404`; `409 ACCOUNT_ARCHIVED`, `PROVIDER_BILL_NAME_TAKEN`, `PROVIDER_BILL_LIMIT`; `422` | `never` |
| GET | `<base>/provider-bills/:id.json` | — | `200` provider bill (archived provider allowed) | `404` | `user-scoped` |
| PATCH | `<base>/provider-bills/:id.json` | update body | `200` provider bill | `400`; `404` (also when the provider is archived); `409 PROVIDER_BILL_KIND_LOCKED`, `PROVIDER_BILL_PROVIDER_LOCKED`, `PROVIDER_BILL_NAME_TAKEN`, `PROVIDER_BILL_PAID` (moving a paid one-off), `ACCOUNT_ARCHIVED` (archived move target); `422` | `never` |
| DELETE | `<base>/provider-bills/:id.json` | — | `204` (skipped payment rows go with it) | `404` (also when the provider is archived); `409 PROVIDER_BILL_PAID` | `never` |
| GET | `<base>/provider-bills/:id/bill-payments.json?page=` | — | `200 { payments, pagination }`, that bill only (archived provider allowed) | `400` invalid `page`; `404` | `user-scoped` |
| POST | `<base>/provider-bills/:id/occurrences/:dueDate/payment.json` | payment body | `201` occurrence | `404`; `400`; `422`; `409 OCCURRENCE_ALREADY_PAID` | `never` |
| DELETE | `<base>/provider-bills/:id/occurrences/:dueDate/payment.json` | — | `204` | `404`; `409 ACCOUNT_ARCHIVED` (paid row on an archived provider or paying account) | `never` |

- **Create body** (`@StrictBody()`) — `kind` (required, `recurring` | `one_off`), `description`
  (required, trimmed, at most 255), and optionally `expected_amount` (decimal string, `> 0`),
  `paying_account_id`, `notes` (at most 2000), the recurring group (`charge_frequency`,
  `due_day`, `due_month`, `bills_from`, `show_in_calendar`) and `due_date`, following the
  [validation matrix](../../../modules/bank/bills/provider-bills.md#kinds). The body never accepts `id`,
  `created_at` or an owner.
- **Update body** — the same fields, all optional (`null` clears), validated on the merged
  state, plus `kind` (accepted only when equal to the stored value, otherwise `409`) and
  `provider_account_id` (moves a one-off; a recurring bill → `409 PROVIDER_BILL_PROVIDER_LOCKED`,
  checked before the target is resolved).
- **Response** — `{ id, provider_account_id, kind, description, paying_account_id,
  expected_amount, notes, charge_frequency, due_day, due_month, bills_from, show_in_calendar,
  due_date, created_at, updated_at }`. `paying_account_id` is the raw id (not `{ id, name }`);
  `expected_amount` is a decimal string in the provider's currency or `null`. Never an owner or
  organization id. Full bill fields appear only on these routes.
- **List** — 50 per page (ledger `pagination` block): recurring bills first by `description`
  (case- and accent-insensitive, then `id`), then one-offs by newest `due_date`, then `id`.
  `kind` filters; an unknown value answers an empty list, never `400` / `404`.
- **History rows** — as in [Bill history](bills.md#bill-history); `source_bill` is set, `bill` only on
  one-off rows. `off_schedule` is computed against that bill's own schedule.
- **Payment body** — as in [Pay, skip and undo](bills.md#pay-skip-and-undo); `record_charge` is accepted
  for both kinds. Check order: path `404`, `:dueDate` `404`, body `400`, paying account `422`,
  then `409`. Paying writes the row keyed by `(provider_bill_id, due_date)` (one-offs by
  `bill_id`) and the same transactions as any provider payment; two bills of one provider pay on
  the same date independently. A bill with a `null` `expected_amount` needs an explicit amount.
- **`:dueDate`** — strictly parsed `YYYY-MM-DD` (impossible dates → `404`). **Pay / skip**: a real
  nominal occurrence of that bill (generator check for `recurring`, only inside the 366-day
  window and only while it has a schedule, `show_in_calendar` is `true` and the provider is
  active; equality with `due_date` for `one_off`), otherwise `404`. **Undo** finds the row with
  no schedule check, so off-schedule payments can be undone.
- **404** — the uniform body for an unknown, non-numeric, foreign, other-context or debt id.

## Error codes

| Status | Code | When |
|---|---|---|
| 400 | `VALIDATION_FAILED` / validation | Violation of the matrix; a field of the other group; bad `due_month` pairing; non-whitelisted field |
| 403 | `FORBIDDEN` | Uniform: the member's role is below the route's [minimum role](../bank.md#minimum-role) (every `DELETE` needs `admin`) |
| 404 | `NOT_FOUND` | Uniform: unknown, foreign, other-context or debt id; malformed or not-an-occurrence `:dueDate`; a write on an archived provider's bill |
| 409 | `PROVIDER_BILL_KIND_LOCKED` | PATCH sends a different `kind` |
| 409 | `PROVIDER_BILL_PROVIDER_LOCKED` | PATCH moves a recurring bill to another provider |
| 409 | `PROVIDER_BILL_NAME_TAKEN` | Recurring `description` already used on the provider |
| 409 | `PROVIDER_BILL_PAID` | DELETE, or moving a one-off, with a paid payment |
| 409 | `PROVIDER_BILL_LIMIT` | 51st recurring bill on a provider |
| 409 | `ACCOUNT_ARCHIVED` | Create under an archived provider; archived move target; undo of a paid row on an archived account |
| 409 | `TRANSACTION_CLEARED` | Undo of a payment whose linked transaction is cleared |
| 409 | `OCCURRENCE_ALREADY_PAID` | Paying or skipping an occurrence that already has a row |
| 422 | `ACCOUNT_NOT_FOUND` / `CURRENCY_MISMATCH` | `paying_account_id` (or a one-off's move target currency) fails the checks; generic body |

## Caching

- GETs are `user-scoped` (`X-Cache-Allow`), set by `@OwnerScopedController('bank')`.
- Writes are `never` (`@CachePolicy(CacheClass.Never)`, `X-Skip-Cache`), and the class-level
  `InvalidatesOwner()` clears `/bank` or `/orgs/:id/bank`, which covers `accounts.json`
  (`bills_summary`), the calendar, overdue and the history routes.
- Navi warms none of them. The proxy needs no change: the `*.json` rule covers these paths.
