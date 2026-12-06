# Record the baseline and add shared account-type scenario helpers

**Record the baseline first.** Before editing anything, record the per-file test counts of the six specs. The expected total is 851. This command prints the total and the count for each file:

```
docker-compose run --rm -T ward_tests bash -c 'yarn jest --json --outputFile=/tmp/r.json src/bank/tests/<files...> >/dev/null 2>&1; node -e "const r=require(\"/tmp/r.json\");console.log(r.numTotalTests);for(const t of r.testResults)console.log(t.name.split(\"/\").pop(),t.assertionResults.length)"'
```

**Why the helpers.** The provider-expense, investment and debt specs share most of their layout. `support/account-type-e2e.ts` already covers uniform 404, caching and logging, but it is 196 lines and must not absorb more. Add two **new** support files, each at most 300 lines, with JSDoc on every export. Use the same lazy getter style as `account-type-e2e.ts` (`getApp: () => app`, `getRepos: () => repos`). You can import its `CreateAccount` / `AccountRoute` types.

## `support/account-type-scenarios.ts` (~200 lines)

**Factory.** It replaces each spec's local helper closures, so call sites such as `createDebt(orgId, ...)` can stay as they are:

```ts
export interface AccountTypeSpec {
  type: 'provider_expense' | 'investment' | 'debt'; // POST type, ?type= value and nested body key
  getApp: () => INestApplication;
  getRepos: () => InMemoryBankRepos;
  create: CreateAccount;
  accountPath: (orgId: number | null, id: number) => string;
  patch: (orgId: number | null, id: number, body: Body) => request.Test;
  detailsOf: (id: number) => object | undefined;
  addTransaction: (orgId: number | null, id: number) => request.Test;
}

export function accountTypeSpec(opts: {
  type; seed: string; // 'Accountant' | 'CDB' | 'Loan'
  details: (repos: InMemoryBankRepos) => { rows: Array<{ accountId: number }> };
  transaction: Body; // provider -10.00 'Charge', investment 10.00 'Application', debt 10.00 'Payment'
  getApp; getRepos;
}): AccountTypeSpec
```

**Scenario helpers.** All of them are called inside `describe.each(CONTEXTS)` and take `orgId`. Each one must register exactly the same number of tests as the code it replaces.

| Helper | What it registers |
|---|---|
| `itRejectsATypeChange(spec, orgId)` | 1 test, "rejects a type change". PATCH `{type:'regular'}` and `{type: spec.type}` both answer 400. Called inside the spec's own `describe('PATCH')`. |
| `itLocksTheCurrencyAfterTransactions(spec, orgId, { noun, fields })` | 1 test, `locks the currency once ${noun} has transactions`. Used by provider and debt. |
| `describeArchivedAccount(spec, orgId, { title, itTitle, fullFields, expected, lockedBodies, malformedBodies, assertKept })` | A describe with 1 test. The test archives the account, renames it, expects 409 ACCOUNT_ARCHIVED for each locked body and 400 for each malformed body, expects 409 for a transaction, then calls `assertKept`. |
| `describeDelete(spec, orgId, { noun, fullFields })` | `describe('delete')` with 2 tests: delete without transactions (removes the details row), and 409 with transactions (keeps the details). |
| `describeNameUniquenessAcrossTypes(spec, orgId, { seed, others, unarchive })` | `it.each(others)`: `clashes with an active %s account (case-insensitive) on create, rename[ and unarchive]`. Provider uses `unarchive: false`, and its title changes. Investment and debt titles stay the same. |
| `describeList(spec, orgId, { plural, queryTypes, balanceCalls, detailsFindCalls, untouched?, listTitle? })` | 2 tests: "lists only ..." and the N+1 check. Inject `balanceCalls: () => AccountBalancesQuery.groupedCalls` from the spec rather than importing it here. Provider passes `untouched` (bills `findCalls`) and can pass `listTitle` to keep its current title. |

## `support/account-type-validation.ts` (~70 lines)

| Helper | What it registers |
|---|---|
| `itRejectsNestedBodies(spec, orgId, { cases, assertPristine })` | `it.each`, "rejects %s with a 400 on create and PATCH". POST `{[type]: body}` returns 400 and the row count doesn't change. Then create, PATCH returns 400, and `assertPristine` runs. |
| `itAcceptsNestedBodies(spec, orgId, { cases })` | `it.each`, "accepts %s", with `toMatchObject` on `created[type]`. Used by investment and debt. Provider's single 32-character test uses `toEqual`, so it stays local. |

## Constraints

- Every optional branch must be used by at least one spec, or coverage drops. That covers `unarchive: false`, `untouched` and `listTitle`. Drop any option no spec needs.
- Steps 02–04 consume these helpers. Write the helpers and migrate the three specs together, so lint and coverage pass at the end of step 04.

## Files to Change

- `backend/src/bank/tests/support/account-type-scenarios.ts` (new): the `accountTypeSpec` factory and the shared describe/it scenario helpers.
- `backend/src/bank/tests/support/account-type-validation.ts` (new): the nested-body reject/accept `it.each` helpers.
