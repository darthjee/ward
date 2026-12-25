# Test support and specs

Update the registries that otherwise fail:
- `tests/support/core/route-discovery.ts`: add `CategoriesController` to `KNOWN_CONTROLLERS`.
- `tests/support/bank/org-roles.fixtures.ts`: add the 5 write routes; `tests/bank/org-roles.e2e-spec.ts`
  goes from 28 to 33 (also the JSDoc).
- `tests/support/bank/build-bank-test-app.ts` (`fakeDataSource`): register `Category`.
- `tests/support/bank/in-memory/`: a `categories` repo with active-name uniqueness and delete
  restriction, and `categoryId: null` by default on transactions. Put it in a separate file:
  `in-memory-bank-repos.ts` is at the `max-lines` limit.
- `tests/support/bank/bank-controllers.ts` (`fakeLoader`) and `tests/bank/bank-module.loader.spec.ts`.
- `tests/support/database/integration/test-data-source.ts`: add to `MIGRATIONS` and `ENTITIES`.
- `tests/database/integration/migrations-round-trip.integration-spec.ts`: add `bank_categories`
  to the sorted table list.
- `tests/database/integration/bank-schema.down.integration-spec.ts`: one extra undo first, with
  assertions.
- `tests/database/integration/bank-schema.provider-bills.integration-spec.ts`: add the extra undo
  to every `undoLastMigration` sequence (grep for other counting specs too).

New specs:
- `tests/bank/categories/`: service and controller (e2e) specs mirroring the account ones: CRUD,
  validation and unknown fields, archived filter and sorting, name clash (create, rename,
  unarchive), idempotent archive/unarchive, delete guard, owner matrix (uniform 404), org roles
  (reads for every member, writes `admin`), cache classes, lazy loading. Add MySQL
  `*.integration-spec.ts` for name uniqueness (case, accent) and the delete guard with a
  referencing transaction row.
- `tests/database/integration/bank-schema.categories.integration-spec.ts`: schema, check
  constraint, indexes and FK (schema specs live there by convention).
- `tests/database/migrations/`: unit spec for the migration, using `fake-query-runner.ts`.

All paths above are relative to `backend/`.

## Files to Change
- `backend/tests/support/` — registries, fakes, seed helpers listed above.
- `backend/tests/bank/categories/` — new specs.
- `backend/tests/bank/` — org-roles, loader and lazy-loading specs.
- `backend/tests/database/` — new and updated migration/schema specs.
