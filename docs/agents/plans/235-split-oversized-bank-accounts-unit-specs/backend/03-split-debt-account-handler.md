# Split debt-account.handler.spec.ts

`backend/src/bank/tests/debt-account.handler.spec.ts` is 324 lines (42 tests):
`describe('DebtAccountHandler')` (L31-310, shared `const handler = new DebtAccountHandler()`)
with two top-level `it`s and children `validateCreate`, `validateUpdate` (L117-233, ~117
lines), `loadDetails`, `saveDetails`, `serialize`; plus a separate `describe('normaliseRate')`
(L312-324) that tests `account-types/rate.ts`, not the handler. Top-level helpers: `BRL`
(L10), `stored(overrides)` (L12-27), `debt` (L29). Moving only the rate block leaves ~310
lines, so the full three-way split is needed.

1. Create `backend/src/bank/tests/support/debt-account-handler.fixtures.ts` exporting `BRL`,
   `stored(overrides)` and `debt`, moved verbatim (with a short header comment / JSDoc,
   following `support/bills.fixtures.ts`). It imports `defaultDebtState`, `type DebtState`,
   `type DebtDetailsDto` and the `DebtDetails` entity. ~40 lines.
2. Create `backend/src/bank/tests/rate.spec.ts` with the `describe('normaliseRate')` block
   moved verbatim, importing `normaliseRate` from `../account-types/rate.js`. ~15 lines.
3. Create `backend/src/bank/tests/debt-account.handler.update.spec.ts` containing
   `describe('DebtAccountHandler', () => { const handler = new DebtAccountHandler(); describe('validateUpdate', …) })`
   with the block moved verbatim. Imports: `BadRequestException`, `DebtAccountHandler`,
   `defaultDebtState`, `todayUtc` (`../ledger-date.js`) and the fixtures (only those used).
   ~127 lines.
4. In the original file, remove the `validateUpdate` and `normaliseRate` blocks and the local
   helpers; import `BRL`, `stored`, `debt` from the new fixtures file; drop now-unused imports
   (`normaliseRate`, `DebtState`, `DebtDetailsDto`, and any others no longer referenced).
   ~173 lines.

Expected: 42 tests total across the three spec files.

## Files to Change
- `backend/src/bank/tests/support/debt-account-handler.fixtures.ts` — new; `BRL`, `stored()`, `debt`
- `backend/src/bank/tests/rate.spec.ts` — new; `normaliseRate` block
- `backend/src/bank/tests/debt-account.handler.update.spec.ts` — new; `validateUpdate` block under the same `DebtAccountHandler` wrapper
- `backend/src/bank/tests/debt-account.handler.spec.ts` — remove moved blocks/helpers, import fixtures, prune imports
