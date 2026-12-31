# Bank — Bills

A **bill** is something to pay on a due date. Ward uses a **hybrid model**: a debt's bills are
derived from the debt account's own schedule, a [credit card](credit-card.md#statements-as-bills)'s
statements from its cycle and ledger, and a provider-expense account holds N stored
[provider bills](bills/provider-bills.md#provider-bills), each `recurring` (a schedule) or `one_off` (one due date). The
Calendar merges both. Part of the [Bank module](../bank.md); the
pages are in [ui/providers-and-bills.md](ui/providers-and-bills.md).

Endpoints: [Routes — Bank → Bills and calendar](../../backend/routes/bank/bills.md) ([calendar](../../backend/routes/bank/calendar.md))
and [Provider bills](../../backend/routes/bank/provider-bills.md).

## Scope

- **Debt schedules are derived, never stored.** A debt's **occurrences** are computed per
  request from the schedule the account already carries (instalment, frequency, `dueDay`,
  `dueMonth`) plus the [schedule fields](bills/provider-bills.md#schedule-fields). No copy, no sync.
- **Card statements are derived, never stored.** The dates come from the card's closing / due
  cycle and the amount from its ledger balance at closing; no statement or provider bill row
  exists. See [Statements as bills](credit-card.md#statements-as-bills).
- **Provider schedules are stored on recurring provider bills.** A provider (one tax id, one
  ledger) may hold **several recurring bills** (an ISP's internet, phone and mobile), each with
  its own schedule; their occurrences are computed per request from each bill.
- **Every bill belongs to an account** — there is no bill without a provider (or debt / card)
  account.
- **One-offs** are provider bills with `kind = one_off`, for what no schedule models (a yearly
  tax, a fine, a repair).
- Only `monthly` and `yearly` periods; other periods are decided against.
- **Auto-pay or payment execution is out of the product**: Ward records what happens, it never
  moves money.

Deferred: *Automatic bill import* (Open Finance, boleto reading;
[#103](https://github.com/darthjee/ward/issues/103)) and *Projected balance* using upcoming
bills ([#104](https://github.com/darthjee/ward/issues/104)). Categories on bills belong
to [#89](https://github.com/darthjee/ward/issues/89); receipts on paid bills to
[#96](https://github.com/darthjee/ward/issues/96).

## Parts

| Part | Concern |
|---|---|
| [Provider bills](bills/provider-bills.md) | The `ProviderBill` entity and `bank_provider_bills` columns, kinds and validation matrix, schedule fields, one-off bills (`bills.json` projection) |
| [Payments](bills/payments.md) | Paying, skipping and undoing, payment keys, validation, bill history |
| [Calendar](bills/calendar.md) | Recurrence rules and the occurrence shape (caps, `overdue.json`) |

## Transaction projection

The transactions a payment created expose their source bill or debt as a read-only `bill` value,
derived from the payment rows (see [Transactions → Bill link](transactions.md#bill-link)). Bill
and payment storage is unchanged: a bill stays a schedule, not a sub-ledger.

- The link follows the payment rows: undo removes it with the row, a rename shows the new
  `description`, and a schedule edit of a recurring bill or a debt keeps the paid rows' nominal
  `due_date`. A one-off bill's due date edit does move it, since the date is copied onto its
  payment row.
- It inherits the owner from the payment's source account, and a ProviderBill that does not
  belong to that account is never exposed (`bill: null`).

> Folded from spec `docs/agents/specs/per-transaction-bill-link/README.md` by #408.

## Reminders

A personal user can opt in to one email before an unpaid bill is due. The full contract is the
[bill-reminders spec](../../specs/bill-reminders/README.md) until #412 folds it here. The opt-in UI is
the [My Account: Bill Reminders section](../auth.md#my-account-bill-reminders).

- Tables `bank_reminder_preferences` and `bank_reminder_deliveries`; logical ids only, no FK or
  join to Auth or provider-bill tables.
- An external scheduler calls a protected, bounded sweep
  ([deployment](../../deployment.md#bill-reminder-scheduler)). Occurrences come from the existing
  Calendar logic, judged on the nominal due date.
- The recipient comes from `AuthService.findReminderRecipient`; the mail is the `bill-reminder`
  template. Routes: [Routes — Bank → Bill reminders](../../backend/routes/bank.md#bill-reminders).

## Data sensitivity and ownership

On top of the [ownership contract](../bank.md#bank-ownership-contract):

1. Provider bills are **personal financial data**. A `ProviderBill` inherits its owner from its
   provider account; a payment row from its source account. No row stores an owner copy, and
   an owner / organization id is never taken from a request body.
2. **Same owner only** — the paying account must belong to the source account's owner. Paying
   an organization's bill from a personal account stays two manual transactions.
3. **The Calendar is per context** — Personal shows personal bills only, an organization only
   its own. One view across owners is the *Combined calendar across owners* epic
   ([#101](https://github.com/darthjee/ward/issues/101)).
4. **Personal context**: owner only; the global admin gets **no** access. **Organization
   context**: every member sees every bill of it; a `user` creates, edits, pays and skips;
   deleting a bill and undoing a payment need `admin` (see
   [Organizations → Roles](../auth/organizations.md#roles)); a too-low role gets the uniform
   `403`, only after the owner-scoped resolve. A non-member, including a global admin
   who is not a member, gets the uniform `404`.
5. Every `409` comes only **after** the owner-scoped resolve, so no code leaks the existence of a
   foreign record; the uniform `404` also covers a non-numeric id and a malformed `:dueDate`.
6. Responses carry no owner fields; accounts by id and name only.
7. Descriptions and notes are financial data; bodies are never logged.

## Owning module

- **`bank`** (lazy tier): bills load with the rest of the lazy module; no new module, no idle
  cost, no new dependency (the date maths is a small pure helper).
- **Paying a bill is an in-module service call** in one DB transaction: **no event** is emitted
  or consumed.
- **Performance** — occurrences are computed in memory per request with a few batched queries:
  the owner's scheduled debts and cards (details loaded in one batch), one grouped ledger query
  pricing every card statement, the recurring bills of the owner's non-archived providers in
  **one** query (`provider_account_id IN (…) AND kind = 'recurring'`, no N+1), the payments in
  the range and the one-off bills in the range. The
  366-day cap bounds the work. Overdue goes back to `billsFrom` and only grows with occurrences
  left open, which is fine at personal scale. Index `bank_bill_payments (source_account_id,
  due_date)`.
- A future **cross-module calendar** must read bank occurrences through an exported service or
  DI token, **never events** (lazy listeners can miss events, see
  [Modular Pattern](../../architecture/modular-pattern.md)): the *Cross-module calendar* epic
  ([#98](https://github.com/darthjee/ward/issues/98)). Reminders before a due date are described
  in [Reminders](#reminders).

## Edge cases

1. **Archived paying account** — can't be chosen for a new payment (422); if it is the stored
   default, the Pay dialog requires another choice. Existing payments are unaffected.
2. **Archived provider** — all its bills leave the Calendar, and come back on unarchive.
3. **Linked transaction edited or deleted by hand** — for a **linked pair** (payment-generated
   with a `transfer`), deleting either row is refused (409 `BILL_PAYMENT_TRANSACTION`, undo the
   payment instead) and an amount edit is mirrored on the other side and also updates the
   payment's `amount` (the charge never follows). Only unlinked legacy pairs (see the backfill in
   [Payments](bills/payments.md#paying-skipping-and-undoing)) and the charge keep the old
   behaviour: the payment row stays and undo removes only the transactions that still exist.
4. **Deleted paying account** — `ON DELETE SET NULL` on the default and on payment rows; the
   payment stays recorded.
5. **Deleted source account or bill** — its payment rows go with it (`ON DELETE CASCADE`). The
   account delete rule still applies (409 while it has transactions).

## Deferred

- Bill link for credit-card statement payments: see
  [Transactions → Deferred](transactions.md#deferred)
- Archive an individual provider bill: [#141](https://github.com/darthjee/ward/issues/141)
- Currency conversion (Calendar totals across currencies): [#88](https://github.com/darthjee/ward/issues/88)
- Cross-module calendar: [#98](https://github.com/darthjee/ward/issues/98)
- Business-day calendar for bills: [#100](https://github.com/darthjee/ward/issues/100)
- Combined calendar across owners: [#101](https://github.com/darthjee/ward/issues/101)
- Calendar feed (iCal / `.ics`): [#102](https://github.com/darthjee/ward/issues/102)
- Automatic bill import: [#103](https://github.com/darthjee/ward/issues/103)
- Projected balance: [#104](https://github.com/darthjee/ward/issues/104)
