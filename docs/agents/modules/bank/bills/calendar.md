# Bank — Bills → Calendar

Part of [Bank — Bills](../bills.md). How occurrences are derived (recurrence) and the shape the Calendar routes return.

## Recurrence

Applies to occurrences derived from debt accounts and recurring provider bills (pure helper
`occurrence-generator.ts`; [card statements](#card-statements) differ). Each recurring bill is its own series: a provider with three
recurring bills produces three series.

- **A schedule exists** when `dueDay` **and** `billsFrom` are set, `showInCalendar` is `true`
  and the account (for a bill, its provider) is not archived.
- **Start** — the first occurrence is the first due date on or after `billsFrom`. The opening
  date is not used, so an old loan produces no backlog of phantom overdue instalments.
- **End** — open-ended. `instalmentCount` and a zero balance are not stop conditions; only
  archiving or `showInCalendar` `false` stop it.
- **Clamp** — `dueDay` 29–31 → the month's last day (31 → 30 Apr; 29–31 → 28 Feb, or 29 Feb in
  leap years); yearly 29 Feb → 28 Feb in non-leap years. Exactly one occurrence per period.
- **Weekends** — an occurrence on Saturday or Sunday has an **effective** date on the next
  Monday. No holidays, no per-account rule: the *Business-day calendar for bills* epic
  ([#100](https://github.com/darthjee/ward/issues/100)).
- **Nominal vs effective** — the **nominal** date is after the clamp, before the shift.
  Payments are keyed by the nominal date; the effective date is only for display and the
  overdue check, so changing the shift rule never orphans a payment. One-off bills: both are
  `dueDate`.
- **Archived accounts** produce no occurrences, past or future; their payments stay stored and
  reappear on unarchive.
- **Overdue** — open (neither paid nor skipped) with an effective date before UTC today.

## Card statements

Credit-card occurrences have their own recurrence (`card-cycle.ts`): closing and due days,
`bills_from` guarding the closing date, only closed statements, one per due date, and an amount
derived from the ledger. The rules are in
[Credit card accounts → Statements as bills](../credit-card.md#statements-as-bills). Clamping,
the weekend shift, nominal vs effective, overdue, the range and the caps work as above.
A closed statement owing nothing is listed only when it was paid or skipped.

## Occurrence shape

The Calendar routes return derived occurrences and one-off bills in one `snake_case` shape:

| Field | Notes |
|---|---|
| `kind` | `OccurrenceKind`: `debt`, `provider_bill` (derived from a recurring provider bill), `bill` (one-off) or `credit_card` (card statement) |
| `source_account` | `{ id, name, type }`: the debt / card / provider (for a one-off, its provider) |
| `source_bill` | `{ id, description }` of the provider bill (recurring or one-off), `null` for debts and cards; never `notes` |
| `bill` | `{ id, description }` for one-offs, `null` otherwise |
| `nominal_date` / `effective_date` | See [Recurrence](#recurrence) |
| `expected_amount` | Decimal string, or `null` when the bill / account has none (the Pay dialog then requires an amount), or for a paid / skipped card statement owing nothing |
| `currency` | The source account's currency |
| `status` | `open`, `overdue`, `paid` or `skipped` |
| `payment` | `{ id, status, paid_on, amount, paying_account }` for paid / skipped, else `null` |
| `default_paying_account` | `{ id, name }` or `null` |

Sort: `effective_date`, then `kind`, then the **bill id before the source account id**, so two
bills of one provider on the same day order deterministically. The 366-day range and the
1000-occurrence caps count **total** occurrences across all bills, and `overdue.json` is bounded
the same way, listing each recurring bill's unpaid occurrences independently.

Accounts are exposed by id and name only. Totals are one entry per currency, never summed; the
exact envelopes are in the [routes page](../../../backend/routes/bank/calendar.md#calendar-envelope-and-totals).

## Reminder eligibility

An occurrence is [reminded](../bills.md#reminders) on a channel (email or in-app) when all of
these hold:

- that channel's preference is enabled and belongs to the source's **personal** owner;
- its `kind` is `debt`, `provider_bill` or `bill` (`credit_card` is excluded);
- its `status` is `open` (paid and skipped are out);
- `today <= nominal_date <= today + lead_days`, with `today` in UTC;
- that channel has not delivered its identity: no `sent` email delivery, or no inbox item.

A `sent` email does not block the inbox, and an inbox item does not block email.

Occurrences come from the Calendar logic, never from a second recurrence implementation. The
Calendar filters by **effective** date, so the sweep reads from `today` to
`today + lead_days + 2` (the largest weekend shift) and then filters on `nominal_date`. Weekend
shifts change neither eligibility nor identity.

The [recurrence](#recurrence) rules apply as they are: archived accounts produce nothing,
recurring bills and debts need a schedule shown in the Calendar, and one-off bills need an active
provider and use their exact due date. A missed window is not caught up: once
`nominal_date < today`, nothing is delivered.

> Folded from spec `docs/agents/specs/in-app-notification-center-delivery-of-bill-reminders/specs.md` by #452.

### Reminder migration

The migration that introduced reminders creates the two tables and their indexes only. It creates
no rows, sends nothing (no deploy backfill) and adds no column to existing tables.

> Folded from spec `docs/agents/specs/bill-reminders/README.md` by #412.

