# Issue: Move bank accounts sources to backend/src/bank/accounts

## Description

Part of Epic #297 (split `backend/src/bank/` into concern sub-folders that mirror `backend/tests/bank/<concern>/`). This is the last of its nine sub-issues: it moves the **accounts** concern into `backend/src/bank/accounts/` and its DTOs into `backend/src/bank/accounts/dto/`, then closes the Epic's docs.

Pure move/refactor: no behaviour, API, route, schema or migration change.

**Sequencing:** blocked by #317 (`bills/`). The moves run one after another, because each one edits the shared `bank.module.ts`, `bank-routes.module.ts` and `tests/bank/support/` imports.

**Owner:** **backend** agent.

## Problem

The ten account source files still sit flat in `backend/src/bank/`, and the account and account-type DTOs in the shared `backend/src/bank/dto/`, while their specs already live in `backend/tests/bank/accounts/` and `backend/tests/bank/account-types/`. Because of this, `docs/agents/modules/bank.md#tests` still defines the test folders by hand, and `docs/agents/contributing.md` still lists a flat `src/bank/` as a tolerated legacy layout.

## Expected Behavior

- No `.ts` file of the accounts concern is left flat in `backend/src/bank/` (`account-fields.ts` is cross-concern and stays), and the root `dto/` holds only `field-validators.ts`.
- `yarn typecheck`, `yarn lint` and `yarn build` pass.
- The **test** counts for unit/e2e and integration are the same before and after. The unit/e2e **suite** count goes up by exactly one, from the new `account-conflicts` spec; the integration suite count does not change. The PR records the counts before and after.
- Coverage percentages do not drop.
- `tests/bank/bank-lazy-loading.e2e-spec.ts` passes.
- `bank.md#tests` and `contributing.md` describe the Bank tests as mirroring the source.

## Solution

### Files to move

Into `backend/src/bank/accounts/`:

- `accounts.controller.ts`
- `account.service.ts`
- `account.presenter.ts`
- `account-response.ts`
- `account-conflicts.ts`
- `account-refs.ts`
- `account-balances.query.ts`
- `account-schedule.validator.ts`
- `account-reconciliation-guard.ts`
- `paying-account.resolver.ts`

Into `backend/src/bank/accounts/dto/` (from `backend/src/bank/dto/`):

- `create-account.dto.ts`
- `update-account.dto.ts`
- `list-accounts-query.dto.ts`

Into `backend/src/bank/account-types/dto/` (from `backend/src/bank/dto/`):

- `debt-details.dto.ts`
- `investment-details.dto.ts`
- `provider-expense-details.dto.ts`

### Specs

- Split the `account conflicts` cases out of `tests/bank/bank-small-helpers.spec.ts` into `tests/bank/accounts/account-conflicts.spec.ts`, with the cases unchanged. The rest of that spec (`dto/field-validators`, `entities/bigint.transformer`) stays at the root.
- Move `tests/bank/accounts/account-dtos.nested.spec.ts` to `tests/bank/account-types/`: it covers the nested `debt`, `investment` and `provider_expense` objects, whose DTOs move to `account-types/dto/`. `tests/bank/support/account-dtos.pipes.ts`, which it shares with `account-dtos.spec.ts`, stays in `support/`; update the comment in it that names both specs if needed.
- The other specs of moved files already sit in `tests/bank/accounts/` and stay there.

### Docs

- Rewrite `docs/agents/modules/bank.md#tests` so the Bank test folders are described as mirroring `src/bank/<concern>/` (placement rule: "mirror the source path"), and remove its closing "not yet split" paragraph. Keep the notes on the root specs and on `support/`.
- Remove the flat `src/bank/` (#297) from the tolerated legacy layouts in `docs/agents/contributing.md#backend-backend`. The `auth` (#298) and `database` (#299) entries stay.
- Update docs that point at moved paths. Known today: `docs/agents/modules/bank/reconciliation/model.md` (`account-balances.query.ts`). Re-check the rest of `docs/agents/` with a search.

### Rules

- Use `git mv`, so every move shows up as a rename and not as a delete plus an add. Aim for similarity ≥ 90%; a small file may fall below that when only its import lines changed.
- Rewrite every relative import this breaks, and every `jest.mock` path: in `src/bank/**`, `src/app.module.ts`, `tests/bank/**` (including `support/` and the `*.test-support.ts` fixtures) and `tests/database/integration/**`. `src/auth/account.service.ts` is a different file with the same name; leave it alone.
- These stay where they are: the module-level and cross-concern files at the Bank root (`bank.module`, `bank-module.loader`, `bank-routes.module`, `bank-config.module`, `bank.config`, `settings.controller`, `currency`, `pagination`, `ledger-date`, `amount-input`, `mysql-errors`, `body-reference-errors`, `occurrence-generator`, `occurrence-response`, `account-fields`), the shared `entities/` folder and `dto/field-validators.ts`.
- Imports between concern folders (e.g. `bills/` → `accounts/paying-account.resolver`) are allowed.
- Lazy-loading boundary: controllers and `bank-routes.module.ts` keep using `import type` for anything on the lazy side (services, writers, queries). Add no value import of these.
- If implementing this shows a clearly better owner for a file, it may move elsewhere, provided the PR records the change.

## Benefits

- Completes the Bank split, so the placement rule is "mirror the source path" with no hand-kept table.
- Removes one of the legacy layouts listed in `contributing.md`.
