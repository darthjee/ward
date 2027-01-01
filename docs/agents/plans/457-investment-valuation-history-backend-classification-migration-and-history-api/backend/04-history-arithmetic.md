# History arithmetic

Pure functions under `backend/src/bank/history/`, with no DB or clock access (today is a
parameter). All money is `BigInt` minor units; no floating point.

- Range: apply the five resolution steps in order, returning reversed, empty or the effective range.
- Series: from per-date totals (rows dated `openingDate` to `to`), compute `B`, `E`, `F` and one
  end-of-day point per activity date in range plus `from` and `to`, without duplicates.
- Modified Dietz: `L = to - from + 1` (calendar days, from UTC midnight values);
  `numerator = (E - B - F) * L * 10000`;
  `denominator = B * L + sum(F_i * (to - d_i + 1))`; round half away from zero on integers; format
  with 2 decimals and never `-0.00`.
- Unavailable reasons in order: `before_opening_date`, `zero_length_period`,
  `non_positive_denominator`. Gain is still returned for the last two.

Tests: the spec examples; withdrawals and flow weights on first and last day; boundary points,
carried values, same-day rows, a date netting to zero; no rows, all-zero and negative balances;
each range step including a future opening date with a bare request; zero and negative
denominators; rounding for both signs; large amounts.

Relies on:
- [history-and-returns.md: Balances](../../../specs/investment-valuation-history/history-and-returns.md#balances)
- [history-and-returns.md: Range](../../../specs/investment-valuation-history/history-and-returns.md#range)
- [history-and-returns.md: Series](../../../specs/investment-valuation-history/history-and-returns.md#series)
- [history-and-returns.md: Figures](../../../specs/investment-valuation-history/history-and-returns.md#figures)
- [history-and-returns.md: Modified Dietz](../../../specs/investment-valuation-history/history-and-returns.md#modified-dietz)
- [history-and-returns.md: Empty range](../../../specs/investment-valuation-history/history-and-returns.md#empty-range)
- [history-and-returns.md: Examples](../../../specs/investment-valuation-history/history-and-returns.md#examples)

## Files to Change
- `backend/src/bank/history/history-range.ts` — new: range resolution.
- `backend/src/bank/history/history-series.ts` — new: balances, flows, points.
- `backend/src/bank/history/modified-dietz.ts` — new: return, rounding, formatting, reason.
- `backend/tests/bank/history/` — one spec per file.
