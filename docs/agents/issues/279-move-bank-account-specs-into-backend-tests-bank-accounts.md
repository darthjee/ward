# Issue: Move Bank account specs into backend/tests/bank/accounts/

## Description

Part of Epic #277 (organize the flat Bank test folder by concern). Move the 20 account specs from the flat `backend/tests/bank/` folder into the `backend/tests/bank/accounts/` subfolder, so the specs of one concern sit together. The move is content-preserving: only directories and relative import paths change.

**Blocked by #259** (Move bank tests to `backend/tests/bank`). Until #259 is merged the files still live in `backend/src/bank/tests/`; this issue starts from the post-#259 layout.

## Files to move

From `backend/tests/bank/` to `backend/tests/bank/accounts/`:

- `account-balances.query.spec.ts`
- `account-dtos.nested.spec.ts`
- `account-dtos.spec.ts`
- `account-reconciliation-guard.spec.ts`
- `account-reconciliation-locks.e2e-spec.ts`
- `account-refs.spec.ts`
- `account-response.spec.ts`
- `account.presenter.spec.ts`
- `account.service.debt.spec.ts`
- `account.service.investment.spec.ts`
- `account.service.provider-expense.spec.ts`
- `account.service.regular.spec.ts`
- `account.service.regular.update.spec.ts`
- `accounts.caching.e2e-spec.ts`
- `accounts.controller.spec.ts`
- `accounts.create.e2e-spec.ts`
- `accounts.list.e2e-spec.ts`
- `accounts.owner-context.e2e-spec.ts`
- `accounts.update.e2e-spec.ts`
- `paying-account.resolver.spec.ts`

If any of these files no longer exists, or a new spec matching this concern was added since, apply the placement rule from #277: a spec goes to the folder of the unit under test (the source file it is named after, or for e2e specs the controller/route it drives). If ambiguous, leave it at the root and note it in the PR.

## Rules

- Use `git mv` for every file, so review shows renames.
- Change only relative import specifiers and the module paths inside `jest.mock(...)` / `jest.requireActual(...)`. No `describe`, `it`, `expect`, fixture value or comment changes. No file is renamed, split, merged or deleted.
- Every relative specifier gains exactly one `../`:
  - into the source: `'../../src/bank/ledger.query.js'` → `'../../../src/bank/ledger.query.js'` (same for `src/core/…`);
  - to the harness and doubles: `'./support/bank-e2e.js'` → `'../support/bank-e2e.js'`;
  - to the shared fixtures: `'./account.test-support.js'` → `'../account.test-support.js'`, `'./bank-controllers.test-support.js'` → `'../bank-controllers.test-support.js'`.
- Keep the explicit `.js` extension on every relative specifier (`moduleResolution: NodeNext`).
- Update every `jest.mock` / `jest.requireActual` path together with the imports. A path that no longer resolves fails loudly; a path that resolves to a *different* existing file silently swaps the mock, so review each changed mock line.
- Do not touch `support/`, the root files, `jest.config.mjs`, `tsconfig*.json` or `eslint.config.mjs`. If any of them seems to need a change, the mapping is wrong: stop and revisit the issue.

## Mocked specs (inventory)

Six of the 20 files register module mocks, 29 `jest.mock` lines in total. They are the riskiest part of the move. Each mock line has **two** paths to rewrite: the mocked source module *and* the `jest.requireActual` target of the in-memory double.

| Spec | Mocked source modules |
| --- | --- |
| `account-reconciliation-locks.e2e-spec.ts` | `ledger.query`, `account-balances.query`, `reconciliation.query`, `provider-bills-summary.query` |
| `accounts.caching.e2e-spec.ts` | the same four, plus `transfer-counterpart.query` |
| `accounts.create.e2e-spec.ts` | the same five |
| `accounts.list.e2e-spec.ts` | the same five |
| `accounts.owner-context.e2e-spec.ts` | the same five |
| `accounts.update.e2e-spec.ts` | the same five |

Shape after the move (from `backend/tests/bank/accounts/`, assuming #259 rewrote the source path to `../../src/bank/…`):

```ts
jest.mock('../../../src/bank/ledger.query.js', () => jest.requireActual('../support/in-memory-ledger.query.js'));
```

A mock path that does not resolve makes Jest throw `Cannot find module` at once, which is the safe failure. The silent failure is a path that resolves to some *other* existing file: then the intended source module is left unmocked, the e2e app wires the real TypeORM-backed query, and the spec fails in confusing ways or passes for the wrong reason. After the move, grep the folder and check that every `jest.mock(` path resolves to an existing file under `src/bank/` and every `jest.requireActual(` path resolves under `tests/bank/support/`.

The other 14 files have plain imports only. None uses dynamic `import()`, `require()`, `__dirname` or snapshots, and no file outside `tests/bank/` imports any of the 20 files, so the move breaks no other module's tests.

## Pilot for the epic

This is the first folder child of #277 to be implemented, so its PR sets the pattern for the other nine (#280–#288):

- Prefer a small, reviewable mechanical rewrite (e.g. a `sed` that adds one `../` to relative specifiers in the moved files only) over hand edits, and describe the exact command in the PR description so later children can reuse it.
- If anything in the rules above proves wrong in practice (an import shape the rewrite rule does not cover, a mock that needs more than a path change), record it in the PR description and comment on #277, so the remaining children are corrected before they start.

## Acceptance criteria

- The listed files live under `backend/tests/bank/accounts/`; no other file moved.
- `yarn test` reports the same number of test suites and tests as `main` just before the PR.
- `yarn coverage` percentages unchanged.
- `yarn lint`, `yarn typecheck` and `yarn build` pass; `dist/` contains no test files.
- `git diff -M --stat` shows only renames; hunks touch only `import` / `jest.mock` / `jest.requireActual` lines.

## Verification

- `docker-compose run ward_tests yarn coverage`
- `docker-compose run ward_tests yarn lint`
- `docker-compose run --rm --no-deps ward_tests yarn typecheck`
- `docker-compose run --rm --no-deps ward_tests yarn build`

Responsible agent: **backend**.
