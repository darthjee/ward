# Update the docs

- **`bank.md#tests`**: say that `backend/tests/bank/<concern>/` mirrors `backend/src/bank/<concern>/`, and make the placement rule "mirror the source path", linking to the [general convention](../../../contributing.md#backend-backend). Drop the hand-kept folder list and the file-name-prefix hint. Keep the e2e rule (the concern of the controller it primarily drives, or the root if none dominates), the **Root** note and the **`support/`** note. Remove the closing "not yet split by concern" paragraph. Keep the `## Tests` heading, because `contributing.md` links to its anchor.
- **`contributing.md`**: in "Transitional state", remove the flat `src/bank/` (#297) entry and fix the list's grammar. The `auth` (#298) and `database` (#299) entries stay. Keep the "While a module's source is still flat" sentence, since `auth` still needs it.
- **`reconciliation/model.md`**: the `AccountBalancesQuery` path becomes `backend/src/bank/accounts/account-balances.query.ts`.
- **Search again** in `docs/agents/`, `.claude/agents/`, `AGENTS.md` and `README.md` for every moved file name and for `#297`. `modules/bank/transfers/cross-cutting.md` mentions `paying-account.resolver.ts` by bare name, which stays correct.

## Files to Change

- `docs/agents/modules/bank.md` — rewrite the Tests section
- `docs/agents/contributing.md` — remove the Bank legacy layout
- `docs/agents/modules/bank/reconciliation/model.md` — update the query path
