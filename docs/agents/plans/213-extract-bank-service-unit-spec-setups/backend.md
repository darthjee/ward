# Backend Plan: Extract bank service unit spec setups

Main plan: [plan.md](plan.md)

## Overview
Part of #211 (reduce spec file size). Extract duplicated setups from the bank service unit specs into `backend/src/bank/tests/support/`, then split both specs by their existing `describe` blocks. No production source changes.

## Context
- `account.service.spec.ts` (1062 lines, 92 `it`/`it.each`): `setup()` L28-64, `setupDebt()` L513-538, `setupInvestment()` L712-741, `setupProviderExpense()` L892-927, `NO_SCHEDULE_CHECK` L22, `STORED_DEBT` L502-511, `STORED_INVESTMENT` L704-710, `STORED_PROVIDER_EXPENSE` L886-890, `DEBT_RESPONSE` L662-673 (already local to the debt `responses` describe). Top-level describes: `AccountService` L79-500 (48), `... with debt accounts` L540-702 (16), `... with investment accounts` L743-884 (15), `... with provider-expense accounts` L929-1062 (13).
- `transaction.service.spec.ts` (864 lines, 68 its): helpers `buildTransaction` L24-37, `row` L39-41, `buildStatement` L43-52, `SetupOptions` L54-57, `setup(account, stored, options)` L59-156, `createDto` L158-159, `conflictCode` L161-168. Nested describes under `TransactionService`: `create` (10), `update` (19), `update under the reconciliation locks` (12), `update of a linked transfer row: amount rules` (7), `update of a linked transfer` (2), `delete` (7), `delete of a linked transfer` (3), `ledger` (8).
- `account.test-support.ts` lives at `backend/src/bank/tests/account.test-support.ts` (not under `support/`). It exports `buildAccount`, `NO_BILLS_SUMMARY` and `NO_RECONCILIATION`. Import it from there and do not move it, because about 30 files import it.
- Writer constructors: `TransferPairWriter(transactionRepository, paymentGenerated, reconciliationQuery, registry, counterpartQuery)` and `TransactionWriter(same five, pairWriter)`. They are built today in `transaction.service.spec.ts` L135-141, `support/build-transfer-pair.ts` L64-67 and `transaction.writer.spec.ts` L19-27.
- Jest `testRegex` `.*\.(spec|e2e-spec)\.ts$` picks up the new `*.spec.ts` names and ignores plain `support/*.ts`. Support files fall under the general ESLint `**/*.ts` rules: `max-lines` 300 as a warning, complexity, and JSDoc. They are also counted in coverage.

## Steps

- [01 — Extract buildTransactionWriters](backend/01-build-transaction-writers.md)
- [02 — Add setupAccountService factory](backend/02-account-service-setup.md)
- [03 — Split account.service.spec.ts](backend/03-split-account-service-spec.md)
- [04 — Add transaction service setup](backend/04-transaction-service-setup.md)
- [05 — Split transaction.service.spec.ts](backend/05-split-transaction-service-spec.md)
- [06 — Verify counts and checks](backend/06-verify.md)

## CI Checks
- `backend`: `docker-compose run --rm ward_tests yarn coverage` (CI job: `backend_tests`)
- `backend`: `docker-compose run --rm ward_tests yarn lint` (CI job: `backend_checks`)
- `backend`: `docker-compose run --rm ward_tests yarn typecheck` (CI job: `backend_typecheck`)
- `backend`: `docker-compose run --rm ward_tests yarn test:integration` (CI job: `backend_integration`)

## Notes
- **Discrepancies with the issue, and how they are resolved:**
  - **Locked `findOne` and `accountLocks`:** today the typed setups' locked `findOne` does not record into `accountLocks`. The issue says every locked `findOne` records. Follow the issue: the change only adds behaviour, and no typed test inspects it. Type `accountLocks` as `unknown[]`.
  - **`createDto`, `updateDto`, `codeOf`:** the account spec's versions are used by all three account split files, so under the two-consumer rule they move to `support/account-service-setup.ts`. The issue does not list them.
  - **`mysqlError`:** the account spec's local `mysqlError` is used only in the regular block, so it stays local. Do not swap it for `support/in-memory-where.ts`'s version, because the message differs.
  - **Transaction `createDto`:** it is used only by the `create` block, so it stays local in `transaction.service.write.spec.ts`, despite the issue's list of helpers to move.
  - **Stored fixtures:** `STORED_INVESTMENT` and `STORED_PROVIDER_EXPENSE` have only the factory as a consumer. They still live in and are exported from `support/account-service-setup.ts`, as the issue decides.
- **`null` vs `undefined`:** distinguish them in both factories with `'account' in options` / `=== undefined`, never `??`. `account: null` and `stored: null` are real cases.
- **Fourth writer construction:** `src/database/tests/integration/transfer-pair.integration-spec.ts` L82-90 also builds the writers. It is out of scope, so leave it unchanged.
- **Typed profiles' `lockedManager`:** it aliases `manager`.
- **File size:** if a support file goes over 300 lines, the `max-lines` warning is acceptable. Prefer keeping the profile table compact.
