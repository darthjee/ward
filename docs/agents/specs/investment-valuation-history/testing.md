# Testing

## Migration and write paths

- Each legacy word in several letter cases maps to its value; accented, space-padded, partial and
  free-text descriptions map to `other`, whatever the sign.
- Non-investment rows stay `NULL`; `updated_at` is unchanged; running twice is harmless.
- A `NULL` investment row reads as `other`.
- Every row of the [write paths table](model.md#write-paths), including an
  investment-to-investment transfer, link, unlink and a mirrored edit.

## History and returns

- The [examples](history-and-returns.md#examples), plus withdrawals and flow weights on the first
  and last day.
- Balance points at both boundaries; carried values; several rows on one date; a date netting to
  zero.
- Rows before the opening date are ignored; editing the opening date moves the series.
- No transactions; all-zero balances; negative balances.
- Every range resolution step: both defaults, future opening date with a bare request, reversed
  range, clamp, range ending before the opening date, `to` beyond the limit, malformed dates.
- The three unavailable reasons and their order; zero and negative denominators.
- Rounding half away from zero for both signs, no `-0.00`, and large amounts without precision
  loss.
- Backdated create, edit and delete change the next read.

## API and authorization

- Response shape, key presence and money formatting for currencies with 0, 2 and 3 decimals.
- `classification` validation: `null`, unknown value, non-investment account, omitted on
  create and edit.
- The key is present on every investment transaction object and absent elsewhere.
- Personal and organization contexts, each role, non-members, other owners and non-investment
  ids.
- Archived account reads and rejected writes; classification edit on a cleared row.
- Cache headers on the new route and invalidation after writes.
- Regular, debt, provider-expense and credit-card contracts are unchanged.

## Frontend

- Each range choice and the parameters it sends, including month-end clamping and a reversed
  custom range.
- Custom with a blank or reversed pair keeps the last result; a refetch reuses the last
  parameters. A history `404` hides the section.
- Currency and range labels, figures, chart with one and many points, empty, unavailable and
  error states.
- Refetch after each kind of change.
- Classification required on create, preset by shortcuts, `yield` on Update value, preserved on
  edit, absent on other account types.
- Archived read-only behaviour.

## Acceptance criteria

- [ ] The backend implements the column, migration, history route and classification contract with
  the tests above.
- [ ] The frontend implements the history section and classified entry with the tests above.
- [ ] Lint and tests pass for both.

## Reference

- [Epic #92](https://github.com/darthjee/ward/issues/92)
- [Issue #430](https://github.com/darthjee/ward/issues/430)

## Required tests

This file is the test matrix.
