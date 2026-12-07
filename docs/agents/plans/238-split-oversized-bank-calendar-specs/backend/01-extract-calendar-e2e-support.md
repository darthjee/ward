# Extract calendar e2e support

Create `backend/src/bank/tests/support/calendar-e2e.ts` (about 100 lines, at most 300) holding
the shared setup that lives in `calendar.e2e-spec.ts` today:

- The `JANUARY` constant (`'from=2026-01-01&to=2026-01-31'`), currently at L31.
- `export type CalendarTestApp = () => { app: INestApplication; repos: InMemoryBankRepos };`
- `export function clearRepos(repos: InMemoryBankRepos): void`. This is the current `beforeEach`
  body, which empties `rows` on every repo.
- `export function calendarE2e(current: CalendarTestApp)`. It returns the in-file helpers
  currently at L37–77, moved over unchanged except that `app` / `repos` become
  `current().app` / `current().repos`:
  - `source`, `debt`, `provider`, `calendar`, `overdue`
  - `addBill`, `recurringOf`, `addPayment`, `addProviderPayment`, `archive`

  Define `addPayment` before `addProviderPayment`, because the latter calls it.
- `export type CalendarE2e = ReturnType<typeof calendarE2e>;`

Add JSDoc to every export, plus a header comment listing the specs that use the file, following
`support/provider-bills-e2e.ts`. Reuse `support/bank-e2e.ts` and `support/build-bank-test-app.ts`
exports as imports. Do not edit them.

## Files to Change
- `backend/src/bank/tests/support/calendar-e2e.ts`: new file with the shared calendar e2e helpers.
