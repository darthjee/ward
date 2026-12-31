# Bank — UI: Calendar

Part of [Bank — UI](../ui.md). The Calendar page: list and month views, entries and their actions.

## Calendar

The Calendar lists the occurrences of debts, credit cards, providers and one-off bills:

- **Menu** — a **Calendar** entry in the Bank menu, at `<ui>/calendar`, per owner context.
- **List view** (`<ui>/calendar`, the default):
  - an **Overdue** section, every open occurrence with an effective date before today, oldest
    first, hidden when empty (`overdue.json`);
  - **Upcoming**, the next **60 days** (today included), grouped by week (`calendar.json`);
    paid / skipped entries are muted;
  - per-currency totals of the open expected amounts;
  - an empty state "No bills coming up" with **Add bill** and a hint that debts and providers
    with a due day appear here.
- **Month view** (`<ui>/calendar/month?m=YYYY-MM`) — a month grid on effective dates, browsable
  from any past month up to **12 months ahead** (a later `m` is clamped, an invalid one means
  the current month); overdue highlighted, paid / skipped muted; one `calendar.json` request per
  month; per-currency totals.
- **Entry** — the label is `<source_bill.description> / <provider name>` for provider bills, so
  three bills of one provider read "Internet / Vivo", "Telefone / Vivo", "Móvel / Vivo"; a debt
  or a card statement shows its account name. Then the expected amount (or none), the effective date plus the
  nominal one when the weekend shift moved it ("due Sat 14, moved to Mon 16"), and the status.
  It links to the debt / card / provider detail page, or to the one-off bill's edit page.
- **Pay** dialog (open / overdue) — amount (pre-filled from the expected amount, required; empty
  when there is none), paid on (default today; the browser's local today is the latest date
  offered, while the server accepts up to UTC today plus one day), paying account (pre-filled from
  the default, required when that is null or archived), and **Also record the charge** for
  `provider_bill` and `bill` entries, on by default. Pay, Skip and Undo target the per-bill route
  (`provider-bills/:id/occurrences/:dueDate/payment.json`) for provider bills,
  `bills/:id/payment.json` for one-off `bill` entries, and the account route for debts and
  cards (`record_charge` is never offered or sent for either). A 409 reloads the entry.
- **Skip** (open / overdue) and **Undo** (paid / skipped) ask for confirmation. Undoing a paid
  provider-bill or one-off bill entry also warns that the recorded charge may already have been
  sent to the accountant.

Card statement balances are revolving: an unpaid statement is also part of the next one, so the
open totals count it twice. This is the backend's figure and is not corrected in the UI (see
[Statements as bills](../credit-card.md#statements-as-bills)).

Decisions:

- Weeks start on **Monday** (ISO) for the Upcoming groups and for the month grid, regardless of
  the display locale.
- Below the `md` breakpoint the month view is an **agenda** list of only the days that have
  entries; the grid is shown from `md` up.
- List-view totals show `open` (Overdue from `overdue.json`, Upcoming from `calendar.json`); the
  month view shows `expected` / `paid` / `open`. Totals are never summed across currencies.
- "Today" is the browser's local date. Upcoming covers `[today, today + 59]`; Overdue uses the
  server's UTC today. Upcoming drops the occurrences already listed in Overdue (same kind,
  source account, bill and nominal date).
- A 409 on Pay or Skip (and a 404 / `ACCOUNT_ARCHIVED` on Undo) reloads the view's data; so does
  every successful Pay, Skip or Undo.
- The paying account defaults to `default_paying_account` only when it is among the offered
  non-archived accounts of the entry's currency; otherwise it starts empty and is required.
- The context switch from either calendar page lands on the Calendar list.

Deferred: one view across Personal and every organization, *Combined calendar across owners*
([#101](https://github.com/darthjee/ward/issues/101)); subscribing from an external calendar
app, *Calendar feed (iCal / `.ics`)* ([#102](https://github.com/darthjee/ward/issues/102)).
