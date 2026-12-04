# Migrate debt-accounts spec
In `backend/src/bank/tests/debt-accounts.e2e-spec.ts`:

- Replace the `uniform 404` block (inside the main describe) with:
  `describeUniform404({ type: 'debt', label: 'debt', routes: DEBT_ROUTES, getApp: () => app, getRepos: () => repos, create: createDebt, assertUnchanged: (id) => expect(detailsOf(id)?.dueDay).toBeNull() })`
  — copy the exact existing assertion (there is no transactions check for debt; do not add one).
- Replace the `caching` block with
  `describeCaching({ type: 'debt', getApp: () => app, create: createDebt, patchBody: { debt: { due_day: 3 } } })`.
- Replace the top-level `'debt accounts request / response logging (e2e)'` describe with
  `describeRequestLogging({ title: 'debt accounts request / response logging (e2e)', exercise: async (app) => { ...existing request sequence with the same payloads/expected statuses... }, secrets: ['Secret creditor loan', 'secret-note-marker', '4321.98', '7.6543'] })`.
- Annotate `DEBT_ROUTES` with the harness's exported route type if needed for type-checking.
- Remove now-unused imports (likely `BOB`, `BOB_ORG`, `NOT_FOUND_BODY`, `withoutTimestamp`,
  `NOT_FOUND_CASES`, `OwnerFixtures`); keep everything still referenced. Keep the `jest.mock`
  declarations untouched at the top.
- Run the file's tests and compare titles with the Step 01 baseline.

## Files to Change
- `backend/src/bank/tests/debt-accounts.e2e-spec.ts` — use the harness for the three shared blocks.
