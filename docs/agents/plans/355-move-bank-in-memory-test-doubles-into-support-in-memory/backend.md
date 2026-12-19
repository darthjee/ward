# Backend Plan: Move Bank in-memory test doubles into support/in-memory

Main plan: [plan.md](plan.md)

## Overview
A pure file move inside `backend/tests/bank/support/`: `git mv` ten files, fix the relative paths inside them, and fix every import and `jest.requireActual(...)` path that points to them. The edits are uniform, so do them with two scripted substitutions instead of by hand.

## Context
Last sub-issue of Epic #348, following the same pattern as #349 to #352.

**Precondition: #353 and #354 must be merged into `main`, and `main` merged into this branch.** Both were still open when this plan was written. Before starting, check that `backend/tests/bank/support/transactions/build-transaction-writers.ts` and `backend/tests/bank/support/transfers/build-transfer-pair.ts` exist. If either is missing, stop and report the blocker; do not move those files here.

## Implementation Steps

### Step 1 — Move the doubles and update the paths

1. On the updated branch, before any edit, record the baseline: suite counts, test counts and coverage percentages from `yarn coverage` and `yarn test:integration`, and the number of `requireActual` calls that name a double (273 when this plan was written):

   ```bash
   grep -rhE "requireActual.*in-memory-" backend/tests/bank | wc -l
   ```

2. From the repository root, move the files:

   ```bash
   mkdir -p backend/tests/bank/support/in-memory
   git mv backend/tests/bank/support/in-memory-*.ts backend/tests/bank/support/in-memory/
   ```

3. In every other file under `backend/tests/bank/`, insert the folder. One substitution covers all five path shapes in the issue, in both imports and `requireActual` strings, and is safe to repeat:

   ```bash
   grep -rlE "/in-memory-" backend/tests/bank --include='*.ts' \
     | grep -v '^backend/tests/bank/support/in-memory/' \
     | xargs perl -pi -e 's{(?<!/in-memory)/in-memory-}{/in-memory/in-memory-}g'
   ```

4. In the moved files, add one `../` to the paths that leave the folder. Run this **once only**. It covers the `requireActual` string in `in-memory-transfer-counterpart.query.ts`:

   ```bash
   perl -pi -e "s{'\.\./\.\./\.\./src/}{'../../../../src/}g; s{'\.\./account\.test-support\.js'}{'../../account.test-support.js'}g" \
     backend/tests/bank/support/in-memory/*.ts
   ```

   Leave the `./in-memory-….js` imports between the moved files as they are. Also leave the comment in `in-memory-reconciliation.query.ts` that quotes `jest.mock('../../src/…')`: that path is relative to the specs, not to the double.
5. Reorder imports with `docker-compose run --rm ward_tests yarn lint_fix`, then check that it touched no file outside `backend/tests/bank/`.

### Step 2 — Verify

1. No double is left at the root, and no old path remains. Both commands must print nothing:

   ```bash
   ls backend/tests/bank/support | grep '^in-memory-'
   grep -rnE "support/in-memory-|'\.\.?/in-memory-" backend/tests/bank | grep -v '^backend/tests/bank/support/in-memory/'
   ```

2. The `requireActual` count from Step 1 is unchanged.
3. Run the commands in [CI Checks](#ci-checks). Suite counts, test counts and coverage percentages must equal the baseline. The specs are the only check on the `requireActual` strings, so do not rely on typecheck alone.
4. Check with `git diff -M --stat origin/main -- backend` that the ten files appear as renames, and that the diff holds only path updates and import reordering.

## Files to Change

Moved to `backend/tests/bank/support/in-memory/`, with paths updated where they leave the folder:

- `backend/tests/bank/support/in-memory-accountant-charges.query.ts`
- `backend/tests/bank/support/in-memory-bank-repos.ts`
- `backend/tests/bank/support/in-memory-ledger.query.ts`
- `backend/tests/bank/support/in-memory-payment-generated.query.ts`
- `backend/tests/bank/support/in-memory-provider-bills-summary.query.ts`
- `backend/tests/bank/support/in-memory-reconciliation-repos.spec.ts` — also imports `account.test-support.js`
- `backend/tests/bank/support/in-memory-reconciliation-repos.ts`
- `backend/tests/bank/support/in-memory-reconciliation.query.ts`
- `backend/tests/bank/support/in-memory-transfer-counterpart.query.ts` — also has a `requireActual` path
- `backend/tests/bank/support/in-memory-where.ts` — no relative imports, so a pure rename

Paths only: the 93 other files under `backend/tests/bank/` that reference the doubles (specs, helpers at the `support/` root and helpers in `support/<concern>/`). The `grep` in Step 1 lists them; do not work from a fixed list, since #353 and #354 move some of them.

## CI Checks
- `backend/`: `docker-compose run ward_tests yarn coverage` (CI job: `backend_tests`)
- `backend/`: `docker-compose run --rm ward_tests yarn test:integration` (CI job: `backend_integration`)
- `backend/`: `docker-compose run ward_tests yarn lint` (CI job: `backend_checks`)
- `backend/`: `docker-compose run --rm --no-deps ward_tests yarn build` (CI job: `backend_build`)
- `backend/`: `docker-compose run --rm --no-deps ward_tests yarn typecheck` (CI job: `backend_typecheck`)

## Notes
- The two substitutions were tried on a scratch copy of the tree as it was after #352: every relative `.js` path under `tests/bank/` still resolved to a file, and the `requireActual` count stayed at 273. Lint and the test suites were not run on that copy.
- The issue's count of 102 importing files is these 93 plus 9 of the moved files, which reference each other.
- `backend/tests/auth/` has its own `in-memory-*` helpers. They stay where they are, so keep every search and substitution inside `backend/tests/bank/`.
- `docs/agents/modules/bank.md` already describes `support/in-memory/`, so no docs change is needed.
- Do not change `backend/src/` or the Jest, TypeScript or ESLint configuration.
