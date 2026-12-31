# Backend: expose credit-card statements as bills

## Context

Part of [Epic #91: Credit card accounts](https://github.com/darthjee/ward/issues/91). Extend the existing hybrid bills and Calendar behavior so credit-card statements become derived occurrences of a card account.

This issue consumes the `credit_card` details contract and generic account routes delivered by #402. It does not execute payments, add statement-import/reconciliation behavior, or add frontend code.

Ward currently derives occurrences for debt accounts and recurring provider bills, and stores one-off provider bills. Credit-card accounts need a third derived source: monthly statement cycles with a closing date, due date and a balance at closing.

A card statement cannot be modeled as a provider bill or a debt: cards are revolving, start at zero, and statement amounts are calculated from the signed ledger. No extra statement table or parallel bill subsystem is appropriate.

## What needs to be done

### Hybrid bill model

- Add `credit_card` to the recurring bill-source types in the in-module Calendar and bill services.
- Extend `OccurrenceKind` with `credit_card`, so the existing `snake_case` Calendar shape can expose cards consistently:
  - `source_account`: `{ id, name, type }`, with `type: "credit_card"`
  - `source_bill: null`, `bill: null`
  - `nominal_date`, `effective_date`, `expected_amount`, `currency`, `status`, `payment` and `default_paying_account`
- Keep statement occurrences derived in memory. Do not create `bank_provider_bills`, card-bill or statement-occurrence rows.
- Reuse `bank_bill_payments` for paid/skipped/undo state. A card payment row uses the existing debt-style derived key: `(source_account_id, due_date)`, with `bill_id = NULL` and `provider_bill_id = NULL`.
- Existing debt and provider-bill behavior stays unchanged.

### Cycle and statement periods

The cycle fields come from #402: `closing_day`, `due_day`, `bills_from`, `show_in_calendar` and `paying_account_id`.

- A card is a monthly recurring bill source only when both `closing_day` and `due_day`, `bills_from` and `show_in_calendar` are set and the account is active.
- Closing dates and due dates clamp 29–31 to the month's end.
- For each monthly period, the closing date is the clamped `closing_day`.
- The nominal due date is the clamped `due_day` on the first following calendar month/day position strictly after the closing date. This makes a due day that precedes the closing day fall in the next month.
- The effective due date moves a nominal Saturday/Sunday to Monday using the existing `shiftWeekend` rule. No holidays or business-day calendar are added.
- `bills_from` is the start guard: generate no closing/due period whose closing date is before `bills_from`; `occurrences`/`overdue` use the existing 366-day and 1000-occurrence caps.
- If #402 is implemented with a separate pair of fields, the same exact field names and 1–31 validation contract must be used here.

### Statement amount

The statement amount is derived, not stored:

- Compute the card balance at the closing date as the card's existing ledger balance: `opening_balance + the sum of transactions dated on/after opening_date and through closing_date`.
- Purchases/charges remain negative and payments/refunds remain positive.
- For a negative closing balance, `expected_amount` is its absolute value (the amount owed).
- For a zero closing balance or a positive closing balance, generate no occurrence. A zero/credit balance is therefore not a payable `0.00` occurrence.
- A later transaction dated after the closing date does not change the amount of an already derived statement.
- There is no cross-currency total and no currency conversion.

This choice makes each card statement a point-in-time calculation of the card ledger while retaining the ledger as the only source of truth. It deliberately does not create a per-statement balance snapshot.

### Account routes and payment effects

- `GET accounts/:accountId/bill-payments.json` accepts `debt` and `credit_card` accounts. Regular, investment and provider-expense accounts still answer the uniform 404.
- `POST accounts/:accountId/occurrences/:dueDate/payment.json` and its DELETE route accept active and archived-card source resolution consistently with debt-derived occurrences:
  - pay/skip requires an occurrence of the card's current schedule and an active card;
  - undo does not require the date to remain on the current schedule, so off-schedule card payments remain undoable;
  - a paid or skipped archived card follows the existing bill lock rules.
- A paid card occurrence creates exactly the existing linked pair:
  - positive transaction on the card (payment);
  - negative transaction on the selected regular paying account (withdrawal);
  - one `bank_transfers` row linking the pair.
- No card charge transaction is created. The existing `record_charge` field is rejected on card occurrences, as it is on debt occurrences.
- `paid_on` follows the existing at-most-UTC-today-plus-one-day rule; amount is a positive decimal in the card currency; `paying_account_id` must be a same-owner, same-currency, non-archived regular account.
- Skip writes only the payment row.
- Undo deletes the card/payment and regular-account/withdrawal pair, the transfer row and the bill-payment row atomically, subject to existing reconciliation/cleared-row locks.
- Paid amount may differ from `expected_amount`; one payment closes the whole occurrence. Partial payment is not added.

### Calendar and history

- The Calendar's existing query loads cards and debt sources without N+1 detail loading.
- Cards disappear while archived or `show_in_calendar = false`; their payment history remains readable.
- Schedule edits and cycle changes keep existing payment rows. Each row marked `off_schedule` is recomputed against the card's current cycle; it remains outside Calendar and can be undone.
- The calendar range and overdue rules are the same as debts/providers: nominal/effective split, sorting, 366-day range, 1000-occurrence cap and currency totals.
- Bill history is paginated and newest due date first, with the existing `BillHistoryRow` shape plus `off_schedule`.

## Alternative solutions considered

- **Store one row per card statement** — rejected. The hybrid bill model deliberately derives debt and recurring occurrences; a statement table would duplicate the ledger and add synchronization/migration churn before there is a statement import feature.
- **Use the reconciliation statement table as the bill** — rejected. Reconciliation checkpoints are manual ledger-clearing records, not due-date schedules, and can be opened/finished independently of the card cycle.
- **Reuse `provider_expense` and store recurring provider bills for cards** — rejected. It would manufacture a provider hierarchy and use charge/accountant semantics; card ledger sign and payment semantics differ.
- **Reuse debt occurrence mechanics without a new kind** — rejected by itself. It could work internally for schedule and keying, but the public source type and card-specific amount calculation must remain explicit. Add `credit_card` to `OccurrenceKind` and keep card/bill source construction separate.
- **Use only the current card balance as `expected_amount`** — rejected. A payment or refund after closing would change an existing statement's amount. Statement amounts must be calculated for the closing date and fixed in the payment/occurrence identity.
- **Create an occurrence for zero/positive balances** — rejected. Ward's bill total and Pay flow represent an amount owed. A zero or credit balance has no obligation and should not produce a pay/skip row.
- **Generate closing/billing rows instead of due-date rows** — rejected. The Calendar and payment model are due-date obligations; closing is a calculation boundary, while the occurrence's payment key is the due date.
- **Use a fixed due offset** — rejected for this issue. #402 defines and validates explicit `due_day`; computing one clamped due date strictly after closing reuses the existing calendar-day convention and keeps schedules editable.
- **Weekends shift payment keys** — rejected. Existing bill behavior keeps the clamped nominal date as the key and shifts only the effective/display date.
- **Execute card payments or auto-pay** — rejected. Ward records signed transactions and never moves money.

## Scope boundaries

In scope:

- Extend bill-source types and detail loading for credit cards.
- Extend monthly occurrence generation and calendar assembly for card closing/due cycles.
- Calculate closing-date statement balances from the generic ledger.
- Extend account-level pay/skip/undo and account-level bill history to cards.
- Reuse the existing bill-payment writer, transfer-linked pair, rollback, lock, 409 and uniform-404 behavior.
- Update the occurrence kind, route docs and permanent bill/calendar/payment docs.
- Unit, e2e and integration coverage for card statement cycles and writes.

Out of scope:

- Card/statement import and automatic detection of transactions.
- A stored statement table, statement number, statement PDF or receipt.
- Reconciliation checkpoints or reconciliation import behavior (existing reconciliation routes remain unchanged).
- Automatic bill creation, reminders, auto-pay or moving money.
- Business-day/holiday calendars.
- Per-transaction bill linking, currency conversion or projected totals.
- Frontend pages/client code (#404).

## Edge cases

- `closing_day = 31` in April: close on April 30; a 31 in February clamps to Feb 28/29.
- `due_day = 31` in April clamps to April 30.
- Due date is strictly after the closing date. For a close on Jan 31 and due day 15, the due occurrence is Feb 15; for close on Jan 15 and due day 20, it is Jan 20.
- If `bills_from` falls mid-period, do not generate a close or due before the start guard. The first close is the first clamped closing date on/after `bills_from` (or, if the guard is after a close, the next monthly close); the due follows that close.
- If no ledger transaction exists, or closing-balance is positive/zero, no occurrence is generated.
- Transactions dated before `opening_date` remain in the opening-row virtual history and do not alter the close calculation's anchored balance.
- Transactions backfilled after opening or dated after closing do not rewrite an existing statement amount.
- Schedule edits keep existing payment rows; changing close/due/bills_from can make old rows off-schedule.
- Clearing the cycle or setting `show_in_calendar = false` hides occurrences but does not delete payment history or undo capability.
- Archiving hides all card occurrences and denies pay/skip; history stays readable and undo behavior follows existing locks.
- A card's balance is positive (credit), so no positive-balance due is produced even if the UI ledger is positive.
- Duplicate pay/skip races answer `409 OCCURRENCE_ALREADY_PAID`; duplicate writes map using the existing unique key and no partial ledger state remains.
- The account and paying account may not cross owner/context or currency; an unknown/foreign/wrong-type/archived paying account follows `422 ACCOUNT_NOT_FOUND`, and another currency follows `422 CURRENCY_MISMATCH`.
- A card linked transaction is cleared or ticked under reconciliation: undo/check rules reuse the existing pair and reconciliation lock matrix.

## Backward compatibility

- Debt, provider-bill and one-off response bodies keep their existing shapes and behavior.
- Existing payment keys and `bank_bill_payments` schema do not change. The new source type uses the existing derived `(source_account_id, due_date)` key.
- Existing bill/payment routes remain on `/accounts/:accountId/...` but now accept credit cards in addition to debts.
- Existing clients that whitelist `OccurrenceKind` add `credit_card`; unknown enum handling must be updated in the frontend only in #404.
- Existing cards have no occurrences until #402 has stored a valid cycle. The migration in #402 may remain zero-occurrence by default.
- Existing reconciliation, transfer, archive, cache and name rules remain unchanged.

## Testing strategy

### Unit specs

- Card schedule recognition and active/inactive state.
- Clamp and due-date generation across 29/30/31 February/leap years and month boundaries.
- Closing-balance calculation with purchases, payments, refunds and backfilled opening history.
- Zero and positive closing balances: no occurrence.
- Schedule start guard and off-schedule detection.
- `credit_card` payment-body rules: extra/record-charge rejection, amount, paid_on and paying account requirements.

### E2e specs

- Personal and organization card creation/setup, Calendar range and overdue generation.
- Card detail/history and account-level routes in both owner contexts.
- Pay/skip/undo, paid amount differing from expected, duplicate races and atomic rollback.
- Positive, zero and negative closing balances; transactions after closing; no partial payment.
- Archive/unarchive, show-in-calendar false, schedule edits and off-schedule history.
- Owner/currency/role 404/403/422 behavior and uniform path resolution.
- Card source and paying account cannot cross Personal/organization/currency.
- Existing debt/provider/one-off suites remain green and add no behavior change.

### Integration specs

- Ledger sum and bill payment/write lock/rollback behavior under MySQL.
- Concurrent duplicate pays on the same card/due-date, matching the existing duplicate-payment race model.
- Reconciliation-cleared/ticked linked-transaction undo behavior.
- Account balance and closing-date query stay correct at the opening anchor and across backfilled dates.

Run backend coverage, lint, typecheck and build through `docker-compose`; run relevant integration specs as applicable. Record test-count parity for existing bill/calendar suites and the before/after counts for any affected spec split.

## Owning module and data flow

- Owning module: **bank** (lazy tier).
- Implementation stays in `backend/src/bank/calendar/`, `bills/`, `occurrence-generator.ts`, account-types/details and the existing bill-payment services/writers.
- No new module, event, cross-module query or external dependency is introduced.
- The card details row belongs to #402; #403 reads it through `AccountTypeRegistry` just as debt/provider details are read today.
- The ledger, bill-payment and transfer entities are reused; no production writes outside `bank` tables.
- A future cross-module calendar must use an exported Bank service/DI port rather than lazy events, consistent with the modular-pattern docs.

## Data sensitivity and security

- Card balances, statement amounts and payment history are financial data.
- Personal context is owner-only. Organization context: every member reads; everyday pay/skip uses `user`; undo and account-cycle structure writes require `admin`, consistent with existing bank/bill rules.
- Global `isAdmin` does not bypass owner context or organization membership.
- Same-owner-only and same-currency paying-account checks prevent cross-owner/currency probing.
- Every owner/path miss is uniform 404; too-low organization role is uniform 403 after owner resolution.
- Request/response bodies remain excluded from bank logs, and user text remains escaped by the frontend.
- No card credentials, number or CVV are read or stored.

## Performance and memory

- Occurrences remain pure in-memory calculations. No statement table or ahead-of-time generator is added.
- Use batched card detail loading and indexed ledger queries; do not query transactions one card at a time or one statement at a time.
- Closing balance uses the existing account-ledger query/index `(account_id, date, id)` and opening anchor.
- The 366-day range and 1000-occurrence cap bound Calendar work; the current payment map remains batched by source account/bill ids.
- No idle memory or heavy dependency is added to the lazy Bank module.

## Caching

- Calendar and account bill-history GET routes remain `user-scoped`.
- Pay, skip and undo writes remain `never`.
- Account/card-cycle and bill-payment writes invalidate the owner cache prefix as existing account/bill writes do.
- No public route or Navi warm-up entry is added.

## Responsible agent

**backend**, with **data-access** review for ledger closing-balance queries, bill-payment keys/concurrency and transaction locks.

## Dependency and sequencing

- Blocked by #402's `credit_card` account details/cycle contract and account registry.
- #404 is blocked by #403 and #402.
- No implementation route or migration should proceed until the exact field names and schedule contract are stable across #402.

## Documentation updates

Update the permanent docs in the same PR:

- `docs/agents/modules/bank/debt.md` or the new `credit-card.md`: distinguish card cycle and statement behavior from debt schedules.
- `docs/agents/modules/bank/bills.md`: add credit-card derived occurrences to the hybrid model.
- `docs/agents/modules/bank/bills/calendar.md`: add card recurrence, closing/balance rules and source shape.
- `docs/agents/modules/bank/bills/payments.md`: add card pay/skip/undo and key semantics.
- `docs/agents/backend/routes/bank/accounts.md`: add cards to account-level history and occurrence routes.
- `docs/agents/backend/routes/bank/calendar.md`: add `credit_card` to the kind/source examples and totals behavior.
- `docs/agents/backend/routes/bank/bills.md`: add credit-card account-level route support and payment-body rules.

## Acceptance criteria

- [ ] Active, calendar-visible cards with a complete cycle yield `credit_card` occurrences in the Calendar, derived in memory (no new tables or rows).
- [ ] Closing and due dates clamp to month end, due is strictly after closing, weekends shift only the effective date, and `bills_from` guards the start.
- [ ] `expected_amount` is the absolute negative ledger balance at closing; zero or positive balances produce no occurrence.
- [ ] Account bill history and pay/skip/undo routes accept cards, with the linked transfer pair, atomic rollback, 409 and uniform-404 behaviour.
- [ ] Existing debt, provider-bill and one-off behaviour is unchanged.
- [ ] Unit, e2e and integration coverage pass; coverage, lint, typecheck and build pass through `docker-compose`.
- [ ] Permanent bill, calendar, payment and route docs are updated.
