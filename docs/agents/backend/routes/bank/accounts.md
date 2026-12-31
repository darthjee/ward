# Routes — Bank → Accounts

[Routes — Bank](../bank.md) holds the base paths, shared rules and minimum role.

## Account response

```json
{
  "id": 12, "type": "regular", "name": "Nubank", "bank_name": "Nu", "branch": "0001",
  "account_number": "•••• 1234", "currency": "BRL",
  "opening_date": "2026-10-01", "opening_balance": "1000.00", "balance": "987.50",
  "archived_at": null, "notes": null,
  "created_at": "2026-11-08T10:00:00.000Z", "updated_at": "2026-11-08T10:00:00.000Z"
}
```

- `account_number` is masked (`•••• ` + last 4 characters) in every response (the list and the
  create, update, archive and unarchive responses) except the detail response
  (`GET <base>/accounts/:accountId.json`), which returns it in full.
- `balance` (current balance) = `opening_balance` + SUM(transactions dated on or after
  `opening_date`); on the list it comes from one grouped query.
- Each account type adds its nested object under its type name; `regular` has none, `debt`
  carries a `debt` object (see [Debt object](#debt-object)), `investment` carries an
  `investment` object (see [Investment object](#investment-object)), `credit_card` carries a
  `credit_card` object (see [Credit-card object](#credit-card-object)), and `provider_expense`
  carries a `provider_expense` object (see [Provider-expense object](#provider-expense-object)). Sending another type's nested object (e.g.
  `debt` on a regular account) → `400`.
- The **detail** response (not the list) also carries `last_reconciliation`
  (`{ statement_date, statement_balance, reconciled_at }` or `null`) and
  `open_reconciliation_id` (`number | null`); see
  [Reconciliation locks on existing routes](reconciliations.md#reconciliation-locks-on-existing-routes).



| Method | Route | Body | Success | Errors | Cache class |
|---|---|---|---|---|---|
| GET | `<base>/accounts.json?type=regular&archived=false` | — | `200` list of accounts of that `type` (`regular` default, `debt`, `investment`, `credit_card`, `provider_expense`), sorted by name; `archived=true` also lists archived ones (with `archived_at` set); `provider_expense` rows also carry `bills_summary` (see [Provider-expense object](#provider-expense-object)) | `400` type without a handler, invalid `archived` | `user-scoped` |
| POST | `<base>/accounts.json` | `CreateAccountDto` | `201` account | `400` validation / type without a handler / wrong nested object / non-zero `opening_balance` on an investment or credit card; `409 ACCOUNT_NAME_TAKEN` | `never` |
| GET | `<base>/accounts/:accountId.json` | — | `200` account (full number) | `404` | `user-scoped` |
| PATCH | `<base>/accounts/:accountId.json` | `UpdateAccountDto` | `200` account | `400`; `404`; `409 ACCOUNT_ARCHIVED` (anything but `name` on an archived account), `CURRENCY_LOCKED` (currency change once the account has transactions or any statement), `ACCOUNT_RECONCILED` (`opening_date` / `opening_balance` change once any statement exists), `ACCOUNT_NAME_TAKEN` | `never` |
| DELETE | `<base>/accounts/:accountId.json` | — | `204` | `404`; `409 ACCOUNT_HAS_TRANSACTIONS` (message points to archive; also on the FK race) | `never` |
| POST | `<base>/accounts/:accountId/archive.json` | — | `200` account (idempotent) | `404` | `never` |
| POST | `<base>/accounts/:accountId/unarchive.json` | — | `200` account (idempotent) | `404`; `409 ACCOUNT_NAME_TAKEN` | `never` |

`CreateAccountDto`:

| Field | Rule |
|---|---|
| `type` | Optional, default `regular`; `regular`, `debt`, `investment`, `credit_card` and `provider_expense` have handlers; any other type → `400` |
| `debt` | Optional, only with `type: debt` (see [Debt object](#debt-object)) |
| `investment` | Optional, only with `type: investment` (see [Investment object](#investment-object)) |
| `credit_card` | Optional, only with `type: credit_card` (see [Credit-card object](#credit-card-object)) |
| `provider_expense` | Optional, only with `type: provider_expense` (see [Provider-expense object](#provider-expense-object)) |
| `name` | Required; trimmed, non-blank, at most 255 characters; unique per owner among active accounts, case-insensitively (accent-sensitive) |
| `bank_name`, `branch`, `account_number` | Optional, at most 64 characters; trimmed, blank → `null` |
| `currency` | Optional ISO 4217 code from `Intl.supportedValuesOf('currency')`; defaults to `BANK_DEFAULT_CURRENCY` |
| `opening_date` | Optional, defaults to UTC today |
| `opening_balance` | Optional decimal string, default `"0"`; must be `0` on an investment or credit card account (`400` otherwise) |
| `notes` | Optional, at most 2000 characters |

`UpdateAccountDto` has the same fields except `type` (sending it → `400`), all optional;
`null` clears an optional field. Changing `currency` before any transaction keeps the opening
balance's decimal value (`400` when it cannot be represented in the new exponent).

## Debt object

`type: debt` accounts carry a nested `debt` object, stored 1:1 in `bank_debt_details`; the
rules are in [Bank — Debt accounts](../../../modules/bank/debt.md).

```json
"debt": {
  "interest_rate": "1.99", "interest_period": "monthly", "instalment_amount": "500.00",
  "instalment_frequency": "monthly", "due_day": 10, "due_month": null, "instalment_count": 24
}
```

- Present on list rows, the detail and the create / update / archive / unarchive responses of
  debt accounts; absent on other types. Unset fields are `null`; `interest_rate` is returned
  without trailing zeros. Loaded with one query per type on the list (no N+1).
- **Create** — optional; without it a row is still created (all fields `null`,
  `instalment_frequency` `monthly`).
- **PATCH** — merged partially (omitted fields unchanged, `null` clears); the paired rules
  below are checked on the stored details with the request merged on top. `yearly` →
  `monthly` clears `due_month`. A currency change rescales the stored `instalment_amount` like
  `opening_balance` (`400` when it cannot be represented).
- **`400`** — `debt: null`, unknown fields inside it, `debt` on a non-debt account;
  `interest_rate` without `interest_period` (or the reverse); `due_month` missing with
  `yearly` or set with `monthly`; `due_day` outside 1–31, `due_month` outside 1–12,
  `instalment_count` outside 1–2147483647; `instalment_amount` ≤ 0, over the amount bound or with too many
  decimals; `interest_rate` outside 0–100 or with more than 4 decimals.
- **`409 ACCOUNT_ARCHIVED`** — any `debt` field on an archived debt (a field failing the
  format checks above is still a `400`, rejected by the validation pipe first).

- **Schedule fields** (bills, see [Bank — Bills](../../../modules/bank/bills/provider-bills.md#schedule-fields)) — the object also
  accepts `bills_from` (`YYYY-MM-DD` or `null`), `show_in_calendar` (boolean, not nullable,
  default `true`) and `paying_account_id` (positive integer or `null`), and returns
  `bills_from`, `show_in_calendar` and `paying_account: { id, name } | null` (never the raw
  id). Setting `due_day` for the first time while `bills_from` is `null` and not sent sets
  `bills_from` to UTC today; clearing `due_day` keeps it. A `paying_account_id` that is
  unknown, another owner's, in the other context, not `regular` or archived → `422
  ACCOUNT_NOT_FOUND` (one generic body); a visible account of another currency → `422
  CURRENCY_MISMATCH`. A currency-changing account PATCH re-checks the stored default.
- **`bills_summary`** (list only) — every
  `provider_expense` row of `GET <base>/accounts.json` (active and archived) carries a
  top-level field:

  ```json
  "bills_summary": { "count": 3, "monthly": "250.00", "yearly": "1200.00" }
  ```

  - `count` (number): every bill of the provider, recurring and one-off;
  - `monthly` / `yearly`: the sum of `expected_amount` over `kind = 'recurring'` bills with that
    `charge_frequency`, as a decimal string in the provider's currency; one-offs and bills with
    a `null` `expected_amount` are excluded;
  - never `null`: nothing to sum is zero at the currency's exponent (`"0.00"` in BRL, `"0"` in
    JPY); a provider with no bills gets `{ "count": 0, "monthly": "0.00", "yearly": "0.00" }`;
  - list only: absent on `accounts/:accountId.json`, on write responses and on other account
    types; aggregates only, never owner ids;
  - computed in one grouped query over all listed providers (no N+1);
  - cache: the list stays `user-scoped`; provider-bill writes invalidate the owner prefix, which
    covers `accounts.json`.

## Investment object

`type: investment` accounts carry a nested `investment` object, stored 1:1 in
`bank_investment_details`; the rules are in
[Bank — Investment accounts](../../../modules/bank/investment.md).

```json
"investment": {
  "kind": "fixed_income", "yield_rate": "12.5", "yield_period": "yearly",
  "maturity_date": "2028-01-15", "liquidity_days": 0
}
```

- Present on list rows, the detail and the create / update / archive / unarchive responses of
  investment accounts; absent on other types. Unset fields are `null`; `yield_rate` is returned
  without trailing zeros. Loaded with one query per type on the list (no N+1).
- **Create** — optional; without it a row is still created (all fields `null`).
- **Opening balance** — always `0`: a non-zero `opening_balance` on create or PATCH → `400`
  (an account-level rule, enforced by the handler's account hook).
- **PATCH** — merged partially (omitted fields unchanged, `null` clears); the paired
  `yield_rate` ↔ `yield_period` rule is checked on the stored details with the request merged
  on top. The rate is cleared by sending both `null`.
- **`400`** — `investment: null`, unknown fields inside it, `investment` on a non-investment
  account; `yield_rate` without `yield_period` (or the reverse); `kind` not one of
  `fixed_income`, `fund`, `stocks`, `savings`, `pension`, `crypto`, `other`; `yield_period` not
  `monthly` / `yearly`; `yield_rate` outside 0–100 or with more than 4 decimals;
  `liquidity_days` not an integer in 0–2147483647; `maturity_date` not a real `YYYY-MM-DD`
  date (any past or future date is accepted).
- **`409 ACCOUNT_ARCHIVED`** — any `investment` field on an archived investment (a field
  failing the format checks above is still a `400`, rejected by the validation pipe first).

## Credit-card object

`type: credit_card` accounts carry a nested `credit_card` object, stored 1:1 in
`bank_credit_card_details`; the rules are in
[Bank — Credit card accounts](../../../modules/bank/credit-card.md). Charges and payments use
the generic transaction routes unchanged.

Statements are [bills](bills.md): a card also accepts the account-level
`accounts/:accountId/occurrences/:dueDate/payment.json` (POST and DELETE) and
`accounts/:accountId/bill-payments.json` routes, and appears on the [Calendar](calendar.md) as
`kind: credit_card`.

```json
"credit_card": {
  "closing_day": 3, "due_day": 10, "bills_from": "2026-12-31",
  "show_in_calendar": true, "paying_account": { "id": 4, "name": "Nubank" }
}
```

- Present on list rows, the detail and the create / update / archive / unarchive responses of
  credit card accounts; absent on other types. Unset fields are `null`. Loaded with one query
  per type on the list (no N+1).
- **Create** — optional; without it a row is still created (all `null`, `show_in_calendar`
  `true`).
- **Opening balance** — always `0`: a non-zero `opening_balance` on create or PATCH → `400`.
- **PATCH** — merged partially (omitted fields unchanged, `null` clears). The
  `closing_day` / `due_day` pair is checked on the stored details with the request merged on
  top.
- **Request** — takes `paying_account_id` (positive integer or `null`); the response returns
  `paying_account`, never the raw id.
- **`400`** — `credit_card: null`, unknown fields inside it, `credit_card` on another type, only
  one of the two days set, a day outside 1–31, `show_in_calendar` `null`, malformed
  `bills_from`.
- **`422`** — `ACCOUNT_NOT_FOUND` (paying account unknown, another owner's, other context, not
  `regular` or archived), `CURRENCY_MISMATCH`.
- **`409 ACCOUNT_ARCHIVED`** — any `credit_card` field on an archived card (a field failing the
  format checks above is still a `400`, rejected by the validation pipe first).

## Provider-expense object

`type: provider_expense` accounts carry a nested `provider_expense` object, stored 1:1 in
`bank_provider_expense_details`; the rules are in
[Bank — Provider-expense accounts](../../../modules/bank/provider-expense.md). Charges and payments use the generic
transaction routes unchanged.

```json
"provider_expense": { "for_accountant": true, "provider_tax_id": "12.345.678/0001-90" }
```

- Present on list rows, the detail and the create / update / archive / unarchive responses of
  provider-expense accounts; absent on other types. Loaded with one query per type on the list
  (no N+1). The provider carries no schedule, and none of `expected_amount`, `charge_frequency`,
  `due_day`, `due_month`, `bills_from`, `show_in_calendar` or `paying_account` appears in its
  payload. The schedule lives on each provider bill (see [Provider bills](provider-bills.md)).
- **Create** — optional; without it a row is still created (`for_accountant` `true`,
  `provider_tax_id` `null`).
- **PATCH** — merged partially (omitted fields unchanged, `null` clears `provider_tax_id`).
- **Currency change** (only before any transaction) — rescales the provider's bills'
  `expected_amount` like `opening_balance` (`200.00` BRL → `200` JPY; `12.50` BRL → JPY →
  `400`).
- **`provider_tax_id`** — free text, trimmed, blank → `null`, at most 32 characters, no
  format check.
- **`400`** — `provider_expense: null`, unknown fields inside it (**including any
  schedule field**, e.g. `provider_expense.due_day`), `provider_expense` on another type;
  `for_accountant` `null` (not nullable); `provider_tax_id` over 32.
- **`409 ACCOUNT_ARCHIVED`** — any `provider_expense` field on an archived provider-expense
  account (a field failing the format checks above is still a `400`, rejected by the
  validation pipe first).
- The accountant hand-off (`sent_to_accountant_at`, preview, mark sent / unsent) is described
  in [Accountant hand-off](accountant.md).
