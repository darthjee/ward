# Frontend Plan: credit-card accounts and statement bills

Main plan: [plan.md](plan.md)

## Overview

Cards are a fifth account type (`credit_card`) on the existing parameterised account UI. The work
follows `debts/` and `investments/`: a new `components/resources/bank/credit_cards/` folder, two
typed client calls plus one list call, one row in each section / route registry, and card-specific
labels and cycle fields. No second payment, ledger or history component.

## Context

Verified against `backend/src/bank/` and `docs/agents/backend/routes/bank/`.

### Account routes (generic, under `<base>` = `/bank` or `/orgs/:orgId/bank`)

- `GET <base>/accounts.json?type=credit_card&archived=true|false`
- `POST <base>/accounts.json`, `GET|PATCH|DELETE <base>/accounts/:accountId.json`
- `POST <base>/accounts/:accountId/archive.json` and `/unarchive.json`

### Request fields

- Common: `name`, `bank_name` (issuer), `branch`, `account_number` (optional, at most 64),
  `currency`, `opening_date`, `opening_balance` (decimal string, must be zero), `notes`.
  `type: "credit_card"` on create only (400 on PATCH).
- Nested `credit_card` (every key optional; unknown keys are 400):

| Field | Type | Notes |
|---|---|---|
| `closing_day` | int 1-31 or `null` | Set together with `due_day`, checked on the merged state |
| `due_day` | int 1-31 or `null` | Same |
| `bills_from` | `YYYY-MM-DD` or `null` | Backend defaults it to UTC today only when the pair is first set and the key is **not sent** |
| `show_in_calendar` | boolean | Not nullable, default `true` |
| `paying_account_id` | positive int or `null` | Regular, non-archived, same currency and owner |

### Response fields

The common account response (`account_number` masked except on the detail; `balance`,
`archived_at`) plus, on list and detail:

```
credit_card: { closing_day, due_day, bills_from, show_in_calendar,
               paying_account: { id, name } | null }
```

The response never carries `paying_account_id`.

Errors: 400 (validation, one day without the other, non-zero opening balance), 422
`ACCOUNT_NOT_FOUND` / `CURRENCY_MISMATCH` (paying account), 409 `ACCOUNT_ARCHIVED`,
`ACCOUNT_NAME_TAKEN`, `CURRENCY_LOCKED`, `ACCOUNT_RECONCILED`.

### Statements (bills)

- `GET <base>/calendar.json?from=&to=` and `GET <base>/calendar/overdue.json` include entries with
  `kind: "credit_card"`, `source_account: { id, name, type: "credit_card" }`,
  `source_bill: null`, `bill: null`, `nominal_date`, `effective_date`, `expected_amount`
  (string or `null` on a paid / skipped period), `currency`, `status`, `payment`,
  `default_paying_account`.
- `POST|DELETE <base>/accounts/:accountId/occurrences/:dueDate/payment.json`; `:dueDate` is the
  nominal date. Body `{ status: "paid", paid_on, amount, paying_account_id }` or
  `{ status: "skipped" }`. `record_charge` is a 400 on cards. 404 on a non-payable date, 409
  `OCCURRENCE_ALREADY_PAID`.
- `GET <base>/accounts/:accountId/bill-payments.json?page=` returns
  `{ payments: [{ id, status, paid_on, amount, paying_account, due_date, bill: null,
  source_bill: null, off_schedule }], pagination }`.

### Transfers

`TRANSFER_ACCOUNT_TYPES` is `regular`, `debt`, `investment`. Creating a transfer from a card is a
404, and a card cannot be the counterpart of a transfer or link. `credit-card.md` states that
neither transfers nor links accept cards, so the UI offers neither on a card.

Code/doc gap (read from the source, not run): the link writer's path-account check
(`assertLedgerPath` in `transfer-links/transfer-link.writer.ts`) rejects only `provider_expense`,
so linking **from** a card row to a regular counterpart appears to be accepted. Fixing it is a
backend change, out of scope here.

## Steps

1. [Card client calls](frontend/01-client.md)
2. [Card section, list page and routing](frontend/02-section-and-list.md)
3. [Card create and edit pages](frontend/03-create-and-edit.md)
4. [Card detail, cycle info and bill history](frontend/04-detail-and-history.md)
5. [Calendar statement entries](frontend/05-calendar.md)
6. [Permanent docs](frontend/06-docs.md) (owner: architect)

## CI Checks

From `.circleci/config.yml`: job `jasmine` runs `coverage` and job `frontend-checks` runs `lint`
in `frontend/`. `vite build` runs on tag builds (`upload_fe_files`). Locally, from the root:

```bash
docker-compose run --rm ward_fe yarn test
docker-compose run --rm ward_fe yarn coverage
docker-compose run --rm ward_fe yarn lint
docker-compose run --rm ward_fe yarn build
```

## Notes

Differences from the issue (backend wins):

- **Transfers**: the issue asks to reuse the generic ledger, but the backend rejects manual
  transfers and links on cards. The card ledger hides the Transfer row and **Link as transfer**
  (step 4). A card payment outside a statement is two ordinary transactions. Allowing card
  transfers would need a backend change.
- **Default paying account** is optional on the account (`null` allowed). The issue's
  "empty/required" applies only to the Pay dialog; the form shows empty, not required.
- **`bills_from`**: the form always sends the key, so the backend default does not apply on
  create. The existing autofill (today when `due_day` is first typed) covers it. A cycle saved
  with an empty Bills from produces no statements; the help text says so.
- The issue's "422 invalid currency/account body" covers the paying account only; an invalid
  currency is a 400.

Other points:

- Shortcuts: the issue allows card ledger shortcuts but specifies none. None are added.
- Balances are revolving: an unpaid statement is also in the next one, so Calendar open totals
  count it twice. This is backend behaviour; document it, do not correct it client-side.
- Paying on or before the closing date can shrink or null the paid statement's
  `expected_amount`; entries already tolerate `null`.
- Do not add `credit_card` to the debt sign negations (reconciliation, last reconciled line).
- Manual browser smoke test (Personal and one organization) from the issue remains to be done
  after step 5.
