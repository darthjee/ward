# API

`<base>` is `bank` or `orgs/:orgId/bank`.

## History route

`GET <base>/accounts/:accountId/history.json?from=YYYY-MM-DD&to=YYYY-MM-DD`

- Both parameters are optional. No other parameter, no pagination; unknown or repeated parameters
  are `400` (bind with the strict query validation, which does not silently drop them).
- `from` is any real calendar date. `to` also respects the ledger limit (UTC today + 1).
- Only for accounts of type `investment`; another type answers the uniform `404`.

Response `200`:

```json
{
  "currency": "BRL",
  "from": "2026-01-01",
  "to": "2026-01-31",
  "beginning_balance": "0.00",
  "ending_balance": "1010.00",
  "net_cash_flow": "1000.00",
  "gain": "10.00",
  "return_percentage": "1.00",
  "return_unavailable_reason": null,
  "points": [
    { "date": "2026-01-01", "balance": "1000.00" },
    { "date": "2026-01-31", "balance": "1010.00" }
  ]
}
```

- Money fields are signed decimal strings in the account currency's exponent, as elsewhere.
- `from` and `to` are the [effective range](history-and-returns.md#range).
- `return_percentage` is a string or `null`. `return_unavailable_reason` is `null` exactly
  when the percentage is not, else one of `before_opening_date`, `zero_length_period`,
  `non_positive_denominator`.
- For an [empty range](history-and-returns.md#empty-range) every field is `null` except
  `currency`, `return_unavailable_reason` and `points` (`[]`).
- All keys are always present.

## Validation order

1. Organization membership (owner context guard): `404`.
2. Query format (dates, unknown parameters, `to` limit): `400`.
3. Account id, ownership and account type: `404`.
4. Reversed range after defaults: `400`.

All `400` answers here use the code `VALIDATION_FAILED`.

## Classification on transactions

Request: `classification` is an optional field of the transaction `POST` and `PATCH`, one of
the four [values](model.md#column).

- `POST` without it on an investment account stores `other`.
- `PATCH` without it keeps the stored value.
- `null` or an unknown value: `400 VALIDATION_FAILED`.
- Sent for a non-investment account: `400 VALIDATION_FAILED`, checked after the ownership
  `404` and before the archived `409`.
- The transfer and link requests do not accept it.

Response: every real row of an investment account carries a non-null `classification` wherever a
transaction object is returned:

- ledger rows (`GET .../transactions.json`);
- create and edit responses, including an edit of a linked row;
- both rows of the transfer create and link responses, each by its own account type.

The key is **absent** (not `null`) on rows of other account types and on the virtual opening
row. The `transfer.counterpart` sub-object is unchanged.

## Compatibility

No existing route changes its path, status codes or non-investment response. Clients that never
send `classification` keep working.

## Reference

- [Routes: bank transactions](https://github.com/darthjee/ward/blob/main/docs/agents/backend/routes/bank/transactions.md)
- [Routes: bank accounts](https://github.com/darthjee/ward/blob/main/docs/agents/backend/routes/bank/accounts.md)
- [Issue #430](https://github.com/darthjee/ward/issues/430)

## Required tests

See [API and authorization](testing.md#api-and-authorization).
