# investment.md

Edits:

1. **Rules, yield pair (~lines 57-60).** Remove
   "([#52](https://github.com/darthjee/ward/issues/52))" so that the text reads "... is checked
   on the stored details with the request merged on top; the rate is cleared by sending both
   `null`." Re-wrap the lines.
2. **`## Differences from the original spec` (~lines 83-86).** Delete the whole section, heading
   included. Its own text says the facts are "recorded above", so nothing moves. Before
   deleting, confirm that the `maturity_date` and `liquidity_days` ranges and the rate
   formatting are each stated earlier in the file. Leave exactly one trailing newline after
   `## Deferred`.

Do not change the three deferred rows (#92, #86, #88) or the prose links to #86 (~line 35) and
#92 (~line 72).

## Files to Change

- `docs/agents/modules/bank/investment.md`: drop the #52 marker and delete
  `## Differences from the original spec`.
