# Card bill source and closing balances

- `bill-schedule.ts`: add `CARD_TYPE = 'credit_card'` to `BILL_SOURCE_TYPES`, add `'credit_card'` to `OccurrenceKind` and `BillSource.kind`, and add `closingDay` to `BillSource` (`null` for other kinds). Add `cardSourceOf(account, details)`: monthly, `expected: null` (set per statement), default paying account from the details.
- New `CardStatementBalancesQuery`: given card accounts and the latest closing date needed, run **one** query summing `amount` by `(account_id, date)` with `date >= opening_date AND date <= :maxClosing`. Balances per closing date are prefix sums in memory, plus `openingBalance`. This gives no per-card or per-statement queries.
- Helper `amountOwed(balance)`: `-balance` when negative, otherwise `null`.
- Register the query in `bank.module.ts` providers.
- Add an in-memory double, swapped with `jest.mock` like the other query classes in `build-bank-test-app.ts`.

## Files to Change
- `backend/src/bank/bills/bill-schedule.ts`
- `backend/src/bank/bills/card-statement-balances.query.ts` (new)
- `backend/src/bank/bank.module.ts`
- `backend/tests/bank/bills/card-statement-balances.query/card-statement-balances.query.spec.ts` (new)
- `backend/tests/support/bank/in-memory/in-memory-card-statement-balances.query.ts` (new)
