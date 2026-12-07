# Split provider-bills e2e spec
`provider-bills.e2e-spec.ts` (477 lines) has:
- a setup block, lines 1–66, with about 35 lines of closure helpers: `provider`, `regular`, `listPath`, `billPath`, `post`, `recurring`, `oneOff`, `addPayment(repos)`, `archive` and `code`
- a `describe.each(CONTEXTS)` block with create and show, list, update, name and limit conflicts, and delete
- a separate `uniform 404` describe, lines 417–476

Steps:
1. Create `support/provider-bills-e2e.ts` (about 80 lines). It exports `providerBillsClient(app, repos)`, which returns those closures (same shape as `reconciliationClient` in `reconciliation-e2e.ts`), and `code`. Because `app` is only assigned in `beforeAll`, spec files call it lazily through `const api = () => providerBillsClient(app, repos)`.
2. Keep in `provider-bills.e2e-spec.ts`: create and show (5), list (2) and delete (2). Target is about 200 lines.
3. Move to the new `provider-bills.update.e2e-spec.ts`: update (8), plus name and limit conflicts (4), inside the same `describe.each(CONTEXTS)`. Target is about 215 lines.
4. Move to the new `provider-bills.not-found.e2e-spec.ts`: the `uniform 404` block with its own `beforeAll`, the `it.each(NOT_FOUND_CASES)` and its 2 its. This mirrors `bills.not-found.e2e-spec.ts`. Target is about 95 lines.

Each new spec file repeats the needed `jest.mock` lines and the app build and teardown.

## Files to Change
- `backend/src/bank/tests/support/provider-bills-e2e.ts`: new; the provider-bills request client and helpers
- `backend/src/bank/tests/provider-bills.e2e-spec.ts`: trimmed to create/show, list and delete; uses the new client
- `backend/src/bank/tests/provider-bills.update.e2e-spec.ts`: new; update plus name and limit conflicts
- `backend/src/bank/tests/provider-bills.not-found.e2e-spec.ts`: new; uniform 404
