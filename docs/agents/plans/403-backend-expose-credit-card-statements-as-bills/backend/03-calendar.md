# Calendar and overdue

- `CalendarQuery.sources`: load details for debts and cards in one `registry.loadDetails` call and build card sources with `cardSourceOf`. Cards with no cycle or hidden are filtered out; archived ones are already excluded.
- `CalendarService`: generate card statements with `cardStatementsBetween` and price them with the balances query, setting `expected` on a per-occurrence copy of the source. Debt and provider generation is unchanged.
- Drop a card statement only when it owes nothing **and** has no payment row (D3). So filter after the payments are read, and apply the `MAX_OCCURRENCES` check to what remains.
- Overdue uses the same `OVERDUE_WINDOW_DAYS` window.
- `occurrence-response.ts` needs no shape change (`source_bill` and `bill` are already `null`). Totals and sorting work as they are.
- Keep `calendar.service.ts` under 300 lines and complexity 10; move the card pricing into a helper file if needed.

E2e: range and overdue in Personal and organization contexts; negative, zero and positive balances; transactions after closing; unclosed cycle; archive and `show_in_calendar`; currency totals.

## Files to Change
- `backend/src/bank/calendar/calendar.query.ts`
- `backend/src/bank/calendar/calendar.service.ts`
- `backend/tests/bank/calendar/calendar.query.spec.ts`, `calendar.service.spec.ts`
- `backend/tests/bank/calendar/calendar.credit-cards.e2e-spec.ts` (new)
- `backend/tests/support/bank/calendar/calendar-e2e.ts`, `calendar.fixtures.ts`
