# Extract calendar unit fixtures

Create `backend/src/bank/tests/support/calendar.fixtures.ts` (about 50 lines) holding the
module-level fixtures currently at L10–50 of `calendar-units.spec.ts`:

- `TODAY`
- `debtAccount` (id 3) and `providerAccount` (id 4), built with `buildAccount` / `PERSONAL` from
  `../account.test-support.js`
- `debtSource`, built with `billSourceOf`
- `payment(fields?: Partial<BillPayment>): BillPayment`
- `bill(fields?: Partial<ProviderBill>): ProviderBill`

Keep `view(currency, status, expected, paid)` out of this file. Only `calendar totals` uses it,
so it stays local to the totals spec. Add JSDoc to every export.

## Files to Change
- `backend/src/bank/tests/support/calendar.fixtures.ts`: new file with the shared calendar unit fixtures.
