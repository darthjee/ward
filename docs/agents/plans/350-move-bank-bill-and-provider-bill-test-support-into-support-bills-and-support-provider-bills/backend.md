# Backend Plan: Move Bank bill and provider-bill test support into support/bills and support/provider-bills

Main plan: [plan.md](plan.md)

## Overview
Move 7 helpers with `git mv`, fix their own relative imports, then point the 17 importing specs at the new folders.

## Context
Part of Epic #348, which groups the flat `backend/tests/bank/support/` folder by concern. #349 (commit `026a576`) did the same for `accounts/` and `account-types/` and is the precedent. Only file locations, relative paths, import order and two comments change. `backend/src/` and the Jest, TypeScript and ESLint configuration stay untouched.

Before moving anything, record the suite and test counts and the coverage percentages of `yarn coverage` and `yarn test:integration`, to compare afterwards.

## Implementation Steps

### Step 1 — Move the helpers and fix their own imports
From `backend/tests/bank/support/`, create `bills/` and `provider-bills/` and `git mv` the files listed below. First check whether a matching bill or provider-bill helper was added since the issue was written; if so, apply the issue's placement rule.

Inside the moved files:

- `'../../../src/…'` becomes `'../../../../src/…'`.
- `'./bank-e2e.js'`, `'./build-bank-test-app.js'` and `'./in-memory-bank-repos.js'` become `'../…'`, since those files stay at the `support/` root.
- `'./bills.fixtures.js'` in `bills.repo-queries.ts` stays as is: both files move together.
- Comments that name a sibling helper without a path stay as they are.

Two files need their imports reordered for `import/order`, where `../../../../src/…` sorts before `../<file>`:

- `bills.repo-queries.ts`: `./bills.fixtures.js`, then `../../../../src/bank/entities/bill-payment.entity.js`, then `../in-memory-bank-repos.js`.
- `provider-bills-e2e.ts`: after `@nestjs/common`, `../../../../src/bank/entities/bill-payment.entity.js`, then `../bank-e2e.js`, `../build-bank-test-app.js`, `../in-memory-bank-repos.js`.

### Step 2 — Update the importing specs and verify
In the 17 specs below, insert the folder after `support/`: `support/bills/…` or `support/provider-bills/…`. Keep the `.js` extension. No import lines should need reordering here, because `bills/` still sorts between `bank-e2e.js` and `build-bank-test-app.js`, and `provider-bills/` still sorts last; lint confirms it.

In the two `bill-payment.writer` specs, also update the comment path to `support/bills/bill-payment-writer.fake-database.ts`.

Then verify:

- Search `backend/tests/` for the 7 file names and confirm that no import or comment still uses an old path.
- Run every command under "CI Checks". Suite counts, test counts and coverage percentages must match the baseline.
- `git diff -M --stat` against `main` shows the 7 files as renames.

## Files to Change

Moved to `backend/tests/bank/support/bills/`:

- `bill-payment-writer.fake-database.ts` — `src` paths
- `bill-payments-setup.ts` — `src` paths
- `bill-payments.fixtures.ts` — harness paths
- `bill-payments.repo-queries.ts` — in-memory repos path
- `bills.fixtures.ts` — harness paths
- `bills.repo-queries.ts` — `src` and in-memory repos paths, import order

Moved to `backend/tests/bank/support/provider-bills/`:

- `provider-bills-e2e.ts` — `src`, harness and in-memory repos paths, import order

Import paths updated, under `backend/tests/bank/`:

- `bills/bill-payment-transfers.e2e-spec.ts`
- `bills/bill-payment.writer/bill-payment.writer.spec.ts` — also the comment
- `bills/bill-payment.writer/bill-payment.writer.undo-locks.spec.ts` — also the comment
- `bills/bill-payments.history.e2e-spec.ts`
- `bills/bill-payments.pay-races.e2e-spec.ts`
- `bills/bill-payments.pay.e2e-spec.ts`
- `bills/bill-payments.per-bill.e2e-spec.ts`
- `bills/bill-payments.races.integration-spec.ts`
- `bills/bill-payments.undo.e2e-spec.ts`
- `bills/bill-payments.writes.integration-spec.ts`
- `bills/bills.crud.e2e-spec.ts`
- `bills/bills.not-found.e2e-spec.ts`
- `bills/bills.races.e2e-spec.ts`
- `bills/bills.update.e2e-spec.ts`
- `provider-bills/provider-bills.e2e-spec.ts`
- `provider-bills/provider-bills.not-found.e2e-spec.ts`
- `provider-bills/provider-bills.update.e2e-spec.ts`

## CI Checks
- `backend/`: `docker-compose run ward_tests yarn coverage` (CI job: `backend_tests`)
- `backend/`: `docker-compose run --rm ward_tests yarn test:integration` (CI job: `backend_integration`)
- `backend/`: `docker-compose run ward_tests yarn lint` (CI job: `backend_checks`)
- `backend/`: `docker-compose run --rm --no-deps ward_tests yarn build` (CI job: `backend_build`)
- `backend/`: `docker-compose run --rm --no-deps ward_tests yarn typecheck` (CI job: `backend_typecheck`)

## Notes
- `bill-payments-setup.ts` is used only by the two MySQL-backed integration specs, so `yarn test:integration` is what proves its move at run time.
- The issue lists 18 importing files; the 18th is `bills.repo-queries.ts`, which moves itself in Step 1.
- No documentation change: `docs/agents/modules/bank.md` mentions `bill-payments-setup.ts` by name only, and #349 already documented the folders and placement rule.
- No security, data-access or cache review is needed: no endpoint, auth or proxy code changes.
