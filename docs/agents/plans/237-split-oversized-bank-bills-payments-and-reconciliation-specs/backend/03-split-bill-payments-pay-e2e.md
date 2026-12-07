# Split bill-payments pay e2e spec
`bill-payments.pay.e2e-spec.ts` (308 lines) has:
- a `pay` describe with 10 its, lines 52–253
- a `races past the pre-checks (re-checked under row locks inside the write)` describe with 3 its, lines 254–307. Only this describe uses `beforeNextTransaction` and the `repos.accounts` / `repos.bills.locks` spies.

Move the races describe into a new `bill-payments.pay-races.e2e-spec.ts`, inside the same `describe.each`, with the imports, mocks and setup it needs. Remove imports that become unused from the original file. Targets are about 250 and 95 lines. No new support file is needed.

## Files to Change
- `backend/src/bank/tests/bill-payments.pay.e2e-spec.ts`: remove the races describe and its now-unused imports
- `backend/src/bank/tests/bill-payments.pay-races.e2e-spec.ts`: new; the pay race and row-lock re-check cases
