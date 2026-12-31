# Backend Plan: Backend: expose credit-card statements as bills

Main plan: [plan.md](plan.md)

## Overview
Add a pure card-cycle generator and one batched closing-balance query, then plug `credit_card` into the existing Calendar, pay/skip/undo and history paths. Everything stays in the lazy `bank` module.

## Context
- #402 is merged (commit `71f7b9d`). `bank_credit_card_details` (`backend/src/bank/entities/credit-card-details.entity.ts`) has `closingDay`, `dueDay`, `billsFrom`, `showInCalendar`, `payingAccountId`, exposed as `closing_day`, `due_day`, `bills_from`, `show_in_calendar`, `paying_account_id`. The names match the issue. Days are 1-31, stored unclamped, and `closing_day`/`due_day` are a pair.
- `CreditCardAccountHandler.loadDetails` (registered in `AccountTypeRegistry`) batches the rows and attaches `payingAccount`.
- Debt-only gates today: `BILL_SOURCE_TYPES` / `billSourceOf` (`bills/bill-schedule.ts`), `CalendarQuery.sources`, `BillSourceResolver.resolve`, `kind === 'debt'` in `bills/payment-body.ts`, and `onSchedule` in `bills/bill-history.service.ts`.
- `BillPaymentWriter` needs no change: a target with `billId` and `providerBillId` both `null` already behaves as needed, and `recordCharge: false` writes only the linked pair.

## Decisions to confirm before implementing
The issue leaves these open or contradicts itself. The steps assume the recommended answer.

| # | Problem | Recommendation |
|---|---------|----------------|
| D1 | A cycle that has not closed has no closing balance. Summing "through closing" would price every future month with today's balance. | Generate a statement only once `closing < today` (UTC). |
| D2 | Clamping can give two periods the same due date, which is the payment key. Example: closing 28, due 30, 2027: February closes 02-28 and is due 03-30; March closes 03-28 and is also due 03-30. | One occurrence per due date; the later closing wins (its cumulative balance includes the earlier one). |
| D3 | A payment dated on or before the closing date (early or backdated `paid_on`), or a backfill, can turn the closing balance to zero or more. The paid occurrence would disappear, and a repeated pay would answer 404 instead of 409. | A period with a payment row is always emitted and stays addressable, with `expected_amount: null` when the balance is not negative. |
| D4 | The issue says backfilled transactions "do not rewrite an existing statement amount", but the amount is derived with no snapshot. A backfill dated on or before closing does change it. | Only transactions dated after closing leave it unchanged. Fix the wording; no snapshot. |
| D5 | The balance is revolving: an unpaid statement rolls into the next one, and both stay open, so Calendar and overdue totals count it twice. A late payment does not reduce statements already closed. | Keep as specified and document it. Changing it needs a product decision. |
| D6 | The issue guards `bills_from` on the **closing** date; `credit-card.md`, the entity comment, and debt/provider behaviour read as a first due date. | Follow the issue and fix the entity comment and docs. |

## Steps
- [01 - Card cycle generator](backend/01-card-cycle.md)
- [02 - Card bill source and closing balances](backend/02-card-source-and-balances.md)
- [03 - Calendar and overdue](backend/03-calendar.md)
- [04 - Pay, skip, undo and history](backend/04-payments-and-history.md)
- [05 - Integration specs](backend/05-integration-specs.md)
- [06 - Documentation](backend/06-documentation.md)

## CI Checks
From `.circleci/config.yml`:

| Job | Command |
|-----|---------|
| `backend_tests` | `docker-compose run --rm ward_tests yarn coverage` |
| `backend_integration` | `docker-compose run --rm ward_tests yarn test:integration` |
| `backend_checks` | `docker-compose run --rm ward_tests yarn lint` |
| `backend_build` | `docker-compose run --rm --no-deps ward_tests yarn build` |
| `backend_typecheck` | `docker-compose run --rm --no-deps ward_tests yarn typecheck` |

## Notes
- No migration: the existing derived key on `(source_account_id, due_date)` covers cards.
- Record test counts of the existing bill and calendar suites before and after; they must stay green without expectation changes.
- Data-access review: the balance query and the duplicate-pay race.
- The balance is not re-checked inside the write transaction. The paid amount may differ from the expected one, so a concurrent ledger edit is harmless.
- Cards with a cycle show up in the Calendar before #404 lands; #404 must handle `kind: "credit_card"`.
