# Backend Plan: Move database migration specs to backend/tests/database/migrations

Main plan: [plan.md](plan.md)

## Overview
Move the migration unit specs and their query-runner double so that `backend/tests/database/`
mirrors `backend/src/database/`, then document the layout and drop the transitional note.

## Context
- `backend/src/database/` has `data-source.ts`, `mysql-ssl.ts` and a `migrations/` folder, while
  `backend/tests/database/` keeps 19 `*-migration.spec.ts` files, `fake-query-runner.ts` and
  `mysql-ssl.spec.ts` flat at its root, next to `integration/`.
- `fake-query-runner.ts` is imported only by those 19 specs, and itself imports only `typeorm`.
- Each spec has exactly two relative imports: `./fake-query-runner.js` and one
  `../../src/database/migrations/...` path.
- Must not change: anything under `backend/src/`, `mysql-ssl.spec.ts`, anything under
  `backend/tests/database/integration/`, and spec file names or contents other than import paths.

Target layout:

```
backend/tests/database/
├── mysql-ssl.spec.ts          # unchanged
├── migrations/                # the 19 *-migration.spec.ts files
├── support/
│   └── fake-query-runner.ts
└── integration/               # unchanged
```

## Implementation Steps

### Step 1 — Move the specs and the double
Before moving, run both suites (see CI Checks) and note the suite and test counts of each.

From the repository root:

1. Create `backend/tests/database/migrations/` and `backend/tests/database/support/`.
2. `git mv backend/tests/database/*-migration.spec.ts backend/tests/database/migrations/`
   (19 files, names unchanged).
3. `git mv backend/tests/database/fake-query-runner.ts backend/tests/database/support/`
   (content unchanged).
4. In the 19 moved specs, rewrite the import paths only:
   - `'./fake-query-runner.js'` becomes `'../support/fake-query-runner.js'`
   - `'../../src/database/migrations/` becomes `'../../../src/database/migrations/`

   Some specs import the migration through a multi-line `import { ... } from`, so replace the path
   string rather than matching whole import lines.

Re-run both suites, lint and typecheck. The counts must equal the baseline. Check with
`git diff -M --stat origin/main -- backend` that the 20 files show as renames and no other backend
file changed. Commit this step on its own.

### Step 2 — Document the layout
1. `docs/agents/architecture/backend.md`, section "Testing": add a short paragraph or list, after
   the spec-type bullets, stating that `backend/tests/database/` mirrors `backend/src/database/`:
   - Root: `mysql-ssl.spec.ts`, like its source.
   - `migrations/`: migration unit specs, named `<module>-<action>-migration.spec.ts`, which is the
     source name without its timestamp (for example `20261108120023-bank-create-bills.ts` is tested by
     `bank-create-bills-migration.spec.ts`). Not split by module, because the source is not: the
     production glob `dist/database/migrations/[0-9]*.js` would skip sub-folders.
   - `support/`: `fake-query-runner.ts`, the `QueryRunner` double used by those specs.
   - `integration/`: the MySQL-backed schema and migration specs and the shared harness already
     described in the "Integration specs" bullet. Link to that bullet's content, do not repeat it.
2. `docs/agents/contributing.md`, Backend section, "Transitional state" bullet: remove the
   `tests/database/` / #299 note. Check whether #342 is still open
   (`gh issue view 342 --json state`):
   - **Open** (the state at planning time): keep the bullet, and make its example the Bank
     query/service integration specs still in `tests/database/integration/`, which move to
     `tests/bank/<concern>/` in [#342](https://github.com/darthjee/ward/issues/342). Keep the
     sentence that new specs follow the target layout.
   - **Closed**: remove the whole bullet.

Do not create `docs/agents/modules/database.md`: `database` is infrastructure, not a feature module.

## Files to Change
- `backend/tests/database/*-migration.spec.ts` (19 files) — moved to
  `backend/tests/database/migrations/`, import paths updated
- `backend/tests/database/fake-query-runner.ts` — moved to `backend/tests/database/support/`
- `docs/agents/architecture/backend.md` — database test layout and migration spec naming
- `docs/agents/contributing.md` — transitional note replaced or removed

## CI Checks
Run through Docker from the repository root, never on the host:
- `backend`: `docker-compose run --rm ward_tests yarn coverage` (CI job: `backend_tests`)
- `backend`: `docker-compose run --rm ward_tests yarn test:integration` (CI job: `backend_integration`)
- `backend`: `docker-compose run --rm ward_tests yarn lint` (CI job: `backend_checks`)
- `backend`: `docker-compose run --rm ward_tests yarn typecheck` (CI job: `backend_typecheck`)

`backend_build` also runs in CI, but `tsconfig.build.json` includes only `src/`, so this change cannot
affect it.

## Notes
- No Jest, TypeScript, ESLint or CI config change is needed: the unit `testMatch`
  (`tests/**/*.{spec,e2e-spec}.ts`), the TypeScript `include` and `eslint src tests` already cover
  the new folders.
- The integration suite imports none of the moved files; it is run only to confirm its counts.
- #342 is independent and also edits the transitional note in `contributing.md`. If it merges first,
  expect a small conflict there and follow the "Closed" branch of Step 2.
