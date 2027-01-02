# Bank — UI

Index of the bank pages: the Bank menu, one submenu per account type, the provider bills,
Add / edit bill, Bill history, the accountant hand-off, the Calendar and
Categories. Part of the [Bank module](../bank.md). The cross-cutting
frontend mechanics (context in the URL, router tables, section registry, remembered context)
are in [Frontend → Owner context](../../architecture/frontend/owner-context.md).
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
  context (Accounts, Debts, Investments, Credit cards, Providers, Scheduled transfers, Calendar or
  Categories), never on the same
  record id, which would 404. The one-off bill pages (`<ui>/bills/...`) have no list of their own and land on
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
  (account and category New / Edit / Archive / Unarchive / Delete, transaction and bill
  Delete, payment Undo, organization Rename), and admin-only pages opened by URL show a
  permission message instead. The list and the mechanics are in
  [Frontend → Owner context](../../architecture/frontend/owner-context.md); the
  rules are in [Organizations → Roles](../auth/organizations.md#roles).

## Display locale

Amounts, rates, month and currency names follow the user's display locale (*My account*), and
every displayed date goes through `formatDate`. Amount input parsing, native date inputs, API
values and the accountant CSV do not change. See the Display locale section of
[frontend architecture](../../architecture/frontend.md).

## Bank menu

The header's **Bank** dropdown has **Accounts**, **Debts**, **Investments**, **Credit cards**,
**Providers**,
[**Scheduled transfers**](#scheduled-transfers), **Calendar** (see [Calendar](ui/calendar.md)) and [**Categories**](#categories), in that order.

> Folded from spec `docs/agents/specs/recurring-transfers/specs.md` by #428.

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
  (read from the ledger's `total_count`; hidden while a ledger filter is active, as the count is
  then of matching rows only). An archived account shows a banner and only Unarchive
  and Rename.
- **Ledger** — date, description, amount, running balance; newest first with the opening row
  last; 50 rows per page through `?page=`. Transactions are added and edited **inline**, in a
  form row at the top of the ledger, with an **In / Out** toggle; deleting asks for
  confirmation; writes are hidden on an archived account. Dates after today are not offered.
  Notes, counterparty and [category](#transaction-category) are optional, behind toggles.
- **Bill source marker** — see [Bill source marker](#bill-source-marker).
- **Ledger filters** — a compact bar above the ledger: a text search (up to 255 characters,
  applied 300 ms after typing stops) and inclusive *From* / *To* native date inputs (applied at
  once), with a clear control per value and **Clear filters**. The values live in the hash query
  (`?page=&q=&date_from=&date_to=`; blank ones are omitted), so reload and back / forward keep
  them. A filter change goes to page 1; paging and ledger writes keep the filters. A `400` (such
  as a reversed range) shows the page alert and keeps the typed values.
- **Create / Edit** — common fields (name, bank, branch, account number, currency, opening date,
  opening balance, notes). The currency is a searchable ISO select defaulting to
  `default_currency` from `settings.json`, locked once the account has transactions. Opening
  date defaults to today, opening balance to 0. `type` is never shown: it comes from the
  submenu.

### Bill source marker

The ledger (and any view built on its rows) shows a small read-only marker under the description
of a row whose [`bill`](../../backend/routes/bank/transactions.md#the-bill-field) is set:
`Bill: <description> · <due date>`, with the nominal due date in the display locale. It links in
the current Personal or organization context:

| `kind` | Route |
|---|---|
| `provider_bill`, `bill` | `/bank/bills/:id/history` |
| `debt` | `/bank/debts/:id` |

- A `null`, missing or unknown-kind `bill` shows nothing.
- The description is rendered as text, never as HTML.
- A target that returns `404` shows that page's not-found state; no other route is guessed.
- The marker adds no control and replaces no other indicator.

> Folded from spec `docs/agents/specs/per-transaction-bill-link/README.md` by #408.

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

## Credit cards

`<ui>/credit-cards`, `<ui>/credit-cards/new`, `<ui>/credit-cards/:accountId` and
`<ui>/credit-cards/:accountId/edit`: `credit_card` accounts
([model](credit-card.md)). Code: `components/resources/bank/credit_cards/`.

- List columns: name, issuer, card reference (masked), currency, current balance. No total row.
- Detail: a card info block with the cycle (closing day, due day, bills from), Calendar
  visibility and default paying account; the shared ledger with its usual sign (purchases
  negative, payments and refunds positive) and no shortcuts; then the card statements'
  [Bill history](ui/providers-and-bills.md#schedule-fields-and-bill-history). No Transfer button
  and no **Link as transfer**, since transfers do not accept cards.
- Create / Edit: "Bank" is **Issuer**; a single optional **Card reference** (at most 64
  characters) replaces branch and account number, with a hint not to type the full number. There
  is **no opening-balance field** (always `"0"`) and no full card number or CVV field.
- Statement cycle: **Closing day** and **Due day** (1–31, set together; clearing both disables
  statements), **Bills from**, **Show in Calendar** and **Default paying account** (optional; a
  `regular` account of the same currency, cleared when the currency changes). The help text says
  days 29–31 clamp to the month's end, that an empty Bills from produces no statements and that
  nothing is paid automatically.

## Scheduled transfers

Pages of the [transfer schedules](transfer-schedules.md), under the active context's `<ui>`.
Code: `components/resources/bank/transfer_schedules/`.

- **List** (`<ui>/transfer-schedules`) — description (or "source → destination"), accounts,
  amount, frequency, next date, status and a blocked warning; **New scheduled transfer**; empty
  state; pagination.
- **Form** (`…/new` and `…/:scheduleId/edit`) — source and destination selects (active
  `regular`, `debt` and `investment` accounts of the owner; destination limited to the source's
  currency), amount, frequency (read-only on edit), due day, due month when yearly, start and
  optional end date, optional description and notes. A hint explains the weekend shift and that
  past dates are not created.
  - Edit sends **only changed fields**, so notes or `ends_on` can be saved while an account is
    unusable.
  - The selects keep the schedule's current account, labelled archived or unavailable, even when
    it is not eligible.
  - `amount` is also sent when an account changes into another currency, and always when
    `blocked_reason` is `currency_mismatch` (labelled and parsed in the source's current
    currency, which refreshes `currency`).
- **Detail** (`…/:scheduleId`) — every field, the next occurrence, actions (Edit, Pause /
  Resume, Stop, Delete, Skip next) and the occurrence history with state and reason, Unskip where
  allowed, and for a generated pair a link to the account of the occurrence's `source_account`,
  in that type's section. Stop and Delete ask for confirmation, saying existing transfers are
  kept.
- **Skip next** shows only when `next_occurrence` is not `null` and its nominal date is at most
  366 days ahead, so a paused schedule has no skip control, although the route accepts it.
- **Ledger marker** — a linked row with `schedule_id` also shows "Scheduled", linking to the
  schedule.
- Controls follow `useCan`: readers see no writes; Delete and Unskip need the `admin` level.
- States: loading, error alert and `NotFound` on a `404`. A `409` reloads the record and shows a
  readable message.
- The Calendar does not show future transfers; that preview is deferred
  ([#448](https://github.com/darthjee/ward/issues/448)).

> Folded from spec `docs/agents/specs/recurring-transfers/specs.md` by #428.

## Transaction category

Part of the ledger shared by every account detail page. Code:
`components/resources/bank/common/detail/`.

- **Picker** — a **Category** / **Hide category** toggle next to Notes and Counterparty reveals
  an optional select; editing a row that has a category opens it. Ledger shortcuts preselect
  none, and no role or lock rule applies beyond those of editing the row.
- **Options** — **No category**, then *Expense* and *Income* groups sorted by name. Both kinds
  are offered whatever the Out / In direction. Only non-archived categories are listed, plus the
  edited row's own one when archived, as `<name> (archived)`.
- **Loading** — `categories.json?archived=true`, fetched with every account and ledger load. It
  never blocks the ledger and fails silently; a failed refetch keeps the last list. While no
  list is available the select is disabled with a hint and rows show no category.
- **Request body** — `category_id` is the picked id; with none picked it is omitted on create
  and `null` on edit. It is omitted on both while the list is unavailable, so an assignment is
  never cleared by accident.
- **`422 CATEGORY_NOT_FOUND`** — the server's message shows on the form, the typed values are
  kept and the categories are refetched. A pick no longer offered falls back to **No category**.
- **Ledger line** — a muted `Category: <name>` under the description, above the counterparty,
  with ` (archived)` when archived; also on archived accounts and in reconcile mode. Nothing
  shows without a category or for an id missing from the list.

## Categories

`<ui>/categories`, `<ui>/categories/new` and `<ui>/categories/:categoryId/edit`: the
[transaction categories](categories.md) of the active context. Code:
`components/resources/bank/categories/` and `client/bank/CategoriesClient.js`.

- **List** — name and kind (*Income* / *Expense*) in the server's order (by name), no
  pagination. *Show archived* (`?archived=true`) also reveals archived rows, marked as such. A
  **New category** button and an empty state with a create button.
- **Row actions** — there is no detail page and rows are not links. Each row has **Edit**,
  **Archive** or **Unarchive**, and **Delete**; all are disabled while an action is in flight.
  Archive / Unarchive act without confirmation and reload the list. Delete is offered on every
  row, archived or not, behind a confirmation dialog.
- **Errors on a row action** — `409 CATEGORY_HAS_TRANSACTIONS` (delete) and
  `409 CATEGORY_NAME_TAKEN` (unarchive) show the server's message in the page alert, as does a
  403. A 404 reloads the list. A network or 5xx failure shows a dismissible alert whose Retry
  repeats the action. A list 404 (not a member) renders `NotFound`.
- **Create / Edit** — `name` (required, trimmed, at most 255 characters) and `kind` (required,
  nothing preselected on create), both editable at any time, archived categories included.
  Saving or **Cancel** returns to the list. Edit sends only changed fields, and no request when
  nothing changed. `409 CATEGORY_NAME_TAKEN` is a field error on `name`, values kept.
- **Edit load** — there is no single-category route, so the page reads
  `categories.json?archived=true`; an unknown or malformed id renders `NotFound`.

## Reminder inbox

The in-app channel of [bill reminders](bills.md#reminders), at `#/bank/reminder-notifications`
with `?page=`. It is a personal page with no organization form, and it makes no `/orgs/:orgId`
call from any context. Code: `components/resources/bank/reminder_notifications/` and
`client/bank/RemindersClient.js`.

- **Navigation** — a **Reminders** link in the header (not in the Bank menu), shown to logged-in
  approved users in any context. It has no counter, so no page load fetches the inbox and Bank
  stays lazy.
- **Items** — newest first: bill label, account label, nominal due date, amount with currency or
  "not set", and **Open calendar** (`#/bank/calendar`). Pagination follows the other Bank lists;
  there is no polling.
- **Unread** — highlighted and badged "Unread", with **Mark as read**. Opening the page or
  following the calendar link marks nothing.
- **Mark as read** — the button is disabled while its request runs. Success reloads the current
  page; a failure leaves the item unread and shows a dismissible error.
- **States** — loading, error alert with retry, `NotFound` on a load `404`, and an empty state
  linking to [My Account](../auth.md#my-account-bill-reminders).

> Folded from spec `docs/agents/specs/in-app-notification-center-delivery-of-bill-reminders/specs.md` by #452.
