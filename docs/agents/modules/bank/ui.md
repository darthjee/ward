# Bank — UI

Index of the bank pages: the Bank menu, one submenu per account type, the provider bills,
Add / edit bill, Bill history, the accountant hand-off and the Calendar. Part of the
[Bank module](../bank.md). The cross-cutting
frontend mechanics (context in the URL, router tables, section registry, remembered context)
are in [Frontend → Owner context](../../architecture/frontend.md#owner-context-organizations).
Code: `frontend/assets/js/components/resources/bank/` and
`components/common/header/bankMenu/`.

## Sub-docs

| Page | Contents |
|---|---|
| [Linked transfers](ui/linked-transfers.md) | Link / unlink, the Transfer button and form, linked rows |
| [Reconciliation](ui/reconciliation.md) | Entry point and role gating, statement form, reconcile mode, history, markers and locks |
| [Providers and bills](ui/providers-and-bills.md) | Providers, accountant hand-off, schedule fields and Bill history, Add / edit bill |
| [Calendar page](ui/calendar.md) | Menu entry, list and month views, Pay / Skip / Undo |

## Context and links

- Every page lives under the active context's UI prefix, `<ui>`: `#/bank` (Personal) or
  `#/orgs/:orgId/bank` (organization). Links and API calls are built from the active context,
  so every page works in both; with zero organizations the whole module works in Personal.
- **Switching context** from a bank page lands on the **same section's list** in the new
  context (Accounts, Debts, Investments or Providers), never on the same record id, which would
  404. The one-off bill pages (`<ui>/bills/...`) have no list of their own and land on
  Providers.
- **Wrong-type deep links** redirect to the account's own section (a debt opened under
  `<ui>/accounts/:id` goes to `<ui>/debts/:id`, and so on); `GET /accounts/:id.json` returns any
  type.
- **Stale remembered context** — a remembered context is checked against the loaded `/orgs.json`
  list (no 404 request), and only at the entry hash; a direct stale URL renders `NotFound` with
  "Go to Personal".
- User input (names, notes, descriptions) is always rendered escaped, and no owner field is
  shown or sent.
- **Role-gated controls** — in an organization, a `user` does not see the admin-only controls
  (account New / Edit / Archive / Unarchive / Delete, transaction and bill Delete, payment
  Undo, organization Rename), and admin-only pages opened by URL show a permission message
  instead. The list and the mechanics are in
  [Frontend → Owner context](../../architecture/frontend.md#owner-context-organizations); the
  rules are in [Organizations → Roles](../auth/organizations.md#roles).

## Display locale

Amounts, rates, month and currency names follow the user's display locale (*My account*), and
every displayed date goes through `formatDate`. Amount input parsing, native date inputs, API
values and the accountant CSV do not change. See the Display locale section of
[frontend architecture](../../architecture/frontend.md).

## Bank menu

The header's **Bank** dropdown has **Accounts**, **Debts**, **Investments**, **Providers** and **Calendar** (see [Calendar](ui/calendar.md)).

## Shared pages

The submenus are built on shared `bank/common` pieces (list, detail with ledger, inline
transaction form, header and archive actions, common form fields, type guard, confirmation
modal, error alert, schedule fields), parameterised per type, never copied.

- **List** — one type only, sorted by name, no pagination, amounts formatted with `Intl` in each
  account's currency and **no grand total** (currencies may differ). A *Show archived* toggle
  reveals archived rows, marked as such. A **New …** button, an empty state with a create
  button, and each row opens the detail page.
- **Detail** — header with every field (full account number) and the current balance; Edit,
  Archive / Unarchive and Delete. Delete shows only on an active account with no transactions
  (read from the ledger's `total_count`). An archived account shows a banner and only Unarchive
  and Rename.
- **Ledger** — date, description, amount, running balance; newest first with the opening row
  last; 50 rows per page through `?page=`. Transactions are added and edited **inline**, in a
  form row at the top of the ledger, with an **In / Out** toggle; deleting asks for
  confirmation; writes are hidden on an archived account. Dates after today are not offered.
- **Create / Edit** — common fields (name, bank, branch, account number, currency, opening date,
  opening balance, notes). The currency is a searchable ISO select defaulting to
  `default_currency` from `settings.json`, locked once the account has transactions. Opening
  date defaults to today, opening balance to 0. `type` is never shown: it comes from the
  submenu.

## Accounts

`<ui>/accounts`, `<ui>/accounts/new`, `<ui>/accounts/:accountId`,
`<ui>/accounts/:accountId/edit`: `regular` accounts. List columns: name, bank, branch, masked
account number, currency, balance.

## Debts

`<ui>/debts…`: `debt` accounts.

- List columns: name, creditor, balance, instalment amount with its frequency ("500,00 /
  month"), interest rate with its period ("1.99% / month"), currency.
- Detail: a debt info block (rate and period, instalment amount, frequency, due day / month,
  count) and the bill [schedule block](ui/providers-and-bills.md#schedule-fields-and-bill-history). **Add payment**
  (positive, "Payment", amount suggested from the instalment) and **Add interest** (negative,
  "Interest") pre-fill the inline form; hidden on an archived debt.
- Create / Edit: "Bank" is **Creditor**, the opening date **Loan date** and the opening balance
  **Amount owed**, typed positive and stored negated (the UI negates both ways; the API keeps
  the signed `opening_balance`). The interest period appears once a rate is entered; the due
  month only for `yearly`.

## Investments

`<ui>/investments…`: `investment` accounts.

- List columns: name, institution, kind, current value, yield rate with its period, maturity
  date, currency. No total row.
- Detail: an investment info block (kind, rate and period, maturity, liquidity D+N). **Add
  application**, **Add withdrawal** (typed positive, posted negative) and **Update value** (posts
  a "Yield" transaction for the difference, or shows "Value unchanged") above the ledger; hidden
  on an archived investment.
- Create / Edit: "Bank" is **Institution**, the opening date **Start date**; **no
  opening-balance field** (always 0). The yield period appears once a rate is entered.
