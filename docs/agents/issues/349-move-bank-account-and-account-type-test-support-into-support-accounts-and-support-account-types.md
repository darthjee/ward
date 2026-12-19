# Issue: Move Bank account and account-type test support into support/accounts and support/account-types

## Description

Part of Epic #348 (organize the flat `backend/tests/bank/support/` folder). Move 10 files from `backend/tests/bank/support/` into `support/accounts/` and `support/account-types/`. Only file locations and the paths that point to them change.

Not blocked by any other sub-issue of the Epic.

Responsible agent: **backend**.

## Files to move

To `backend/tests/bank/support/accounts/`:

- `account-dtos.pipes.ts`
- `account-service-setup.ts`

To `backend/tests/bank/support/account-types/`:

- `account-type-e2e.ts`
- `account-type-scenarios.ts`
- `account-type-spec.ts`
- `account-type-validation.ts`
- `debt-account-handler.fixtures.ts`
- `debt-accounts.fixtures.ts`
- `investment-accounts.fixtures.ts`
- `provider-expense-accounts.fixtures.ts`

If a matching helper was added since, apply the placement rule.

## Placement rule

1. A helper that serves one concern goes to `support/<concern>/`, with the same folder names as `backend/tests/bank/<concern>/`. A helper named after one concern stays with it even when another concern also imports it.
2. The in-memory doubles go to `support/in-memory/`.
3. The shared harness and cross-concern helpers stay at the `support/` root. If a file is ambiguous, leave it there and say so in the PR.

## Rules

- Use `git mv`, so review shows renames. Do not rename, split, merge or edit the content of any file beyond its paths.
- In the moved files, relative paths that leave the folder gain one `../`: `'../../../src/…'` becomes `'../../../../src/…'`, `'../account.test-support.js'` becomes `'../../account.test-support.js'`, and `'./build-bank-test-app.js'` becomes `'../build-bank-test-app.js'`. Paths between files in the same folder keep `./`.
- In the files that import them, add the folder: `'../support/account-dtos.pipes.js'` becomes `'../support/accounts/account-dtos.pipes.js'`.
- Keep the `.js` extension on every relative path (`moduleResolution: NodeNext`).
- ESLint's alphabetized `import/order` will require reordering import lines: in a moved file, a harness import changes from `'./bank-e2e.js'` to `'../bank-e2e.js'`, which sorts after the `src/` imports instead of before them. `yarn lint_fix` does this; check that it changes nothing else.
- Do not change `backend/src/` or the Jest, TypeScript or ESLint configuration.

## Notes

- `account-dtos.pipes.ts` goes to `accounts/`, where the account DTOs live, although an `account-types/` spec also uses it.
- `backend/tests/auth/support/account-service-setup.ts` is a different file with the same name, imported by three specs in `backend/tests/auth/account/account.service/`. Do not touch it or those imports: limit any bulk path replacement to `backend/tests/bank/`.
- The moved files also import `./in-memory-bank-repos.js` and `./owner-matrix.js`, which stay at the `support/` root in this sub-issue: they become `'../in-memory-bank-repos.js'` and `'../owner-matrix.js'`. #355 moves the in-memory doubles later.

## Documentation

This sub-issue also documents the target layout, so helpers added while the Epic is in progress land in the right place. Describe the final layout, without a transitional note: the folders that do not exist yet are created by the next sub-issues of the Epic.

- `docs/agents/modules/bank.md`, Tests section, `support/` item: replace "It is not split by concern" with the sub-folders (the 10 concern folders plus `in-memory/`), the five files that stay at the `support/` root (`bank-e2e.ts`, `build-bank-test-app.ts`, `lock-states-e2e.ts`, `org-roles.fixtures.ts`, `owner-matrix.ts`) and the placement rule above.
- `docs/agents/contributing.md`, Backend section, "Root and `support/`" item: it says `support/` "is not split". Relax it: a module with a large `support/` may group it by concern, with Bank as the example; small ones stay flat.

## Files that import them

23 files under `backend/tests/` when this issue was written:

- `bank/account-types/account-dtos.nested.spec.ts`
- `bank/account-types/debt-account.handler/debt-account.handler.spec.ts`
- `bank/account-types/debt-account.handler/debt-account.handler.update.spec.ts`
- `bank/account-types/debt-accounts.e2e-spec.ts`
- `bank/account-types/debt-accounts.validation.e2e-spec.ts`
- `bank/account-types/investment-accounts.e2e-spec.ts`
- `bank/account-types/investment-accounts.validation.e2e-spec.ts`
- `bank/account-types/provider-expense-accounts.bills-summary.e2e-spec.ts`
- `bank/account-types/provider-expense-accounts.e2e-spec.ts`
- `bank/account-types/provider-expense-accounts.schedule.e2e-spec.ts`
- `bank/account-types/provider-expense-accounts.validation.e2e-spec.ts`
- `bank/accounts/account-dtos.spec.ts`
- `bank/accounts/account.service/account.service.debt.spec.ts`
- `bank/accounts/account.service/account.service.investment.spec.ts`
- `bank/accounts/account.service/account.service.provider-expense.spec.ts`
- `bank/accounts/account.service/account.service.regular.spec.ts`
- `bank/accounts/account.service/account.service.regular.update.spec.ts`
- `bank/support/account-type-scenarios.ts`
- `bank/support/account-type-spec.ts`
- `bank/support/account-type-validation.ts`
- `bank/support/debt-accounts.fixtures.ts`
- `bank/support/investment-accounts.fixtures.ts`
- `bank/support/provider-expense-accounts.fixtures.ts`

## Acceptance criteria

- `yarn coverage` and `yarn test:integration` pass with the same suite and test counts as `main`, and the coverage percentages are unchanged.
- `yarn lint`, `yarn typecheck` and `yarn build` pass. The exact commands are in the CI table of `docs/agents/contributing.md`.
- The diff contains only renames, path updates and import reordering, plus the documentation changes above.
