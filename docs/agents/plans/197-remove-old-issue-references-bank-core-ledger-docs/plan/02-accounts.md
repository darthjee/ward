# Clean the accounts page

Under `## Data sensitivity and ownership`, drop the "([#11](...))" marker from the "Account number
at rest" rule and keep the sentence, ending at "over TLS."

Delete the `## Differences from the original spec` section in full. Every bullet is already stated in
this page, in `ui.md` (Delete decided from the ledger's `total_count`) or in
`backend/routes/bank.md` (unknown `type` answers 400), so nothing moves.

Keep the #95 link in the no-authorship rule and the `## Deferred` list (#95, #177, #93).

## Files to Change
- `docs/agents/modules/bank/accounts.md` — drop the #11 marker, delete the spec comparison section.
