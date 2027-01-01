# History and returns

Everything is computed on read from `bank_transactions`, using the existing
`(account_id, date, id)` index. Nothing is stored.

## Balances

All dates are calendar dates. Amounts are signed integer minor units; use `BigInt` (or exact
decimal strings from SQL) for sums, never floating point.

- Only rows dated on or after `openingDate` count. Rows before it belong to the virtual opening
  row and never affect history, flows or points.
- Balance at the start of day `d` = `openingBalance` + sum of counted rows dated before `d`.
- Balance at the end of day `d` = `openingBalance` + sum of counted rows dated on or before
  `d`.
- Investment accounts force `openingBalance` to 0, so the balance at the start of the opening
  date is 0. The ledger's derived opening amount
  (`openingBalance - rows before the anchor`) is **not** used here.
- Editing `openingDate` moves the history accordingly.

## Range

The request takes optional inclusive dates `from` and `to`. Resolve them in this order:

1. `to`, when omitted: the later of UTC today and the latest transaction date of the account.
2. `from`, when omitted: `openingDate`, or `to` when `to` is earlier than `openingDate`.
3. `from > to` is a reversed range: `400`.
4. If `to < openingDate`, the range is **empty** (see below).
5. If `from < openingDate`, set `from = openingDate`.

The result is the **effective range**, returned by the API. Step 2 keeps a request without
`from` from being rejected as reversed, including for an account whose opening date is
tomorrow. "Since inception" is the request with neither parameter.

An explicit `to` may be at most UTC today + 1 day, as in the ledger.

## Series

- One point per date in the effective range that has at least one row, plus one at `from` and
  one at `to`, without duplicates, ascending.
- A point is the balance at the **end** of its date. Rows of one date collapse into one point, so
  their order does not change any result.
- A date with activity that nets to zero still has its point.
- Dates without activity carry the previous balance. No daily points are generated.
- `from == to` gives one point. An account with no transactions gives the boundary points with
  balance 0.

## Figures

For the effective range `[from, to]`:

- `B` = balance at the start of `from`.
- `E` = balance at the end of `to`.
- `F` = sum of the signed amounts of `application` and `withdrawal` rows dated in the range.
  `yield` and `other` rows are not cash flows.
- Gain = `E - B - F`.

## Modified Dietz

- Period length in days: `L = to - from + 1`.
- A cash flow `F_i` dated `d_i` counts from the start of its date, with weight
  `(to - d_i + 1) / L`.
- Return = `(E - B - F) / (B + sum(F_i * weight_i))`.

Compute it exactly with integers:

```text
numerator   = (E - B - F) * L * 10000
denominator = B * L + sum(F_i * (to - d_i + 1))
hundredths  = numerator / denominator, rounded half away from zero
```

`hundredths` is the percentage in hundredths of a percent. It is formatted in percent units with
exactly 2 decimals: `"1.00"`, `"-33.33"`, `"0.00"` (never `"-0.00"`).

The percentage is `null`, with a reason, in these cases, checked in this order. The gain is
still returned in the last two.

| Reason | Case |
| --- | --- |
| `before_opening_date` | Empty range |
| `zero_length_period` | Effective `from == to` |
| `non_positive_denominator` | `denominator <= 0` |

## Empty range

When the range ends before `openingDate`, `points` is empty, and the effective range, both
balances, the net cash flow, the gain and the percentage are `null`.

## Examples

Opening date 2026-01-01:

| Rows | Range | B | E | F | Gain | Percentage |
| --- | --- | --- | --- | --- | --- | --- |
| application 1000.00 on 01-01; yield 10.00 on 01-31 | 01-01 to 01-31 | 0.00 | 1010.00 | 1000.00 | 10.00 | `"1.00"` |
| 1000.00 held on 02-01; application 500.00 on 02-15; yield 25.00 on 02-20 | 02-01 to 02-28 | 1000.00 | 1525.00 | 500.00 | 25.00 | `"2.00"` |
| 8.00 held at start; yield 0.01 | any, 2 days or more | 8.00 | 8.01 | 0.00 | 0.01 | `"0.13"` |

## Backdated writes

Creating, editing or deleting a backdated row changes the next read. There is no cache of derived
values in the backend.

The **Update value** action is unchanged: it posts `typed value - current balance` as a
`yield` row on the chosen date. With a past date, the difference is still measured against the
current balance, so the history between that date and today reflects the row as entered. This is a
known limitation.

## Reference

- [Bank: opening balance anchor](https://github.com/darthjee/ward/blob/main/docs/agents/modules/bank/transactions.md#opening-balance-anchor)
- [Bank: investment accounts](https://github.com/darthjee/ward/blob/main/docs/agents/modules/bank/investment.md)
- [Epic #92](https://github.com/darthjee/ward/issues/92)

## Required tests

See [History and returns](testing.md#history-and-returns).
