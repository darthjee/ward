# Clean the transactions page

In the `## Transaction entity` table, extend the Notes cell of the `sentToAccountantAt` row to state
that the `sent_to_accountant_at` key is absent, not `null`, on every other transaction and ledger
row.

Then delete the `## Differences from the original spec` section in full, which removes both #71
links. The other bullets are already stated: mark clearing in `provider-expense.md`, ordering under
`## Ledger`, and the past-the-last-page answer in `backend/routes/bank.md`.

Keep every other link (#86, #87, #88, #89, #90, #96, #104, #175), both in prose and in
`## Deferred`.

## Files to Change
- `docs/agents/modules/bank/transactions.md` — move the absent-key fact into the entity table,
  delete the spec comparison section.
