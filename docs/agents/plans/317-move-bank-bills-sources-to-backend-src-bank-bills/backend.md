# Backend Plan: Move bank bills sources to backend/src/bank/bills

Main plan: [plan.md](plan.md)

## Overview
Same mechanical move as #316 (`provider-bills/`, commit `a9aeef0`), applied to the bills concern. Only file locations and import paths change.

## Context
- Part of Epic #297. `accounts/` (#318) is the last move and comes after this one, so the `account-*` files and `paying-account.resolver.ts` are still at the Bank root.
- The specs are already in `backend/tests/bank/bills/`; none moves.
- Nothing in `backend/` refers to a moved file through `jest.mock` or a dynamic import; every reference is a static import or re-export.

## Implementation Steps

Run every command through Docker, from the repository root, e.g. `docker-compose run --rm ward_tests yarn lint`. Never run `yarn` on the host.

### Step 1 — Record the baseline and move the files

1. Before touching anything, run `yarn coverage` and `yarn test:integration`; note suite counts, test counts and the four coverage percentages. The #316 commit recorded 265 suites / 4793 tests, 98.71% statements / 97.16% branches / 98.2% functions / 98.99% lines, and 31 integration suites / 207 tests. Use your own run as the baseline.
2. Move the files:

```bash
cd backend/src/bank
mkdir -p bills/dto
git mv bills.controller.ts bill.service.ts bill-response.ts bill-conflicts.ts bill-schedule.ts \
  bill-shared.ts bill-source.resolver.ts bill-history.service.ts bill-payments.controller.ts \
  bill-payment.service.ts bill-payment.writer.ts bill-payment-amount-sync.ts bill-payment-undo.ts \
  bill-payment-undo-locks.ts payment-body.ts payment-description.ts bills/
git mv dto/create-bill.dto.ts dto/update-bill.dto.ts dto/list-bills-query.dto.ts \
  dto/pay-occurrence.dto.ts bills/dto/
```

### Step 2 — Rewrite the imports and verify

**Moved files in `bills/`:**

| Import today | Becomes |
|---|---|
| another moved bill file (`./bill-*.js`, `./payment-*.js`, `./bill.service.js`) | unchanged |
| the four moved DTOs (`./dto/create-bill.dto.js`, ...) | unchanged |
| `./dto/field-validators.js` (`payment-description.ts`) | `../dto/field-validators.js` |
| Bank root files (`./account-refs.js`, `./pagination.js`, `./paying-account.resolver.js`, `./bank-module.loader.js`, ...) | `../<file>.js` |
| `./entities/`, `./account-types/`, `./provider-bills/`, `./reconciliations/`, `./transfers/` | `../<folder>/...` |
| `../core/...` | `../../core/...` |

**Moved files in `bills/dto/`:**

| Import today | Becomes |
|---|---|
| `./field-validators.js` | `../../dto/field-validators.js` |
| `../entities/bill-payment.entity.js` (`pay-occurrence.dto.ts`) | `../../entities/bill-payment.entity.js` |
| `../../core/...` | `../../../core/...` |

**Other files:** insert `bills/` into the path, i.e. `./bill-x.js` becomes `./bills/bill-x.js`, `../bill-x.js` becomes `../bills/bill-x.js`, `../dto/pay-occurrence.dto.js` becomes `../bills/dto/pay-occurrence.dto.js`, and `src/bank/bill-x.js` becomes `src/bank/bills/bill-x.js` (likewise `payment-body`, `payment-description`). The files are listed below. `bank.module.ts` needs both its imports and its three re-exports changed.

**Rules:**
- Change only import paths and, where `import/order` demands it, import line order. `yarn lint_fix` sorts them; review its diff so that it touched nothing else.
- Keep every `import type` as it is. In particular `bank-module.loader.ts` and the controllers must not gain a value import of a service, writer or query: that would pull the lazy module into the resident graph.
- Do not split `tests/bank/calendar.occurrences.spec.ts`; only rewrite its import.

**Verify:**
1. `yarn lint`, `yarn typecheck`, `yarn build`, `yarn coverage` and `yarn test:integration` pass. Counts equal the baseline and coverage does not drop. `tests/bank/bank-lazy-loading.e2e-spec.ts` is part of the unit/e2e run and must pass.
2. Nothing of the concern is left flat. This must print nothing:
   ```bash
   ls backend/src/bank/*.ts backend/src/bank/dto/*.ts | grep -E '/(bills?[.-]|payment-|(create|update)-bill\.|list-bills-|pay-occurrence)'
   ```
3. No old path remains. This must print nothing:
   ```bash
   grep -rnE "src/bank/(dto/)?(bills?[.-]|payment-(body|description)|(create|update)-bill\.|list-bills-|pay-occurrence)" backend/src backend/tests docs README.md AGENTS.md --exclude-dir=issues --exclude-dir=plans
   ```
   Relative paths inside `src/` are covered by `yarn typecheck`.
4. After staging, `git diff --cached -M --summary` lists 20 renames and no `create mode` or `delete mode` line for them.
5. Commit the move and the import rewrites together, so no commit is broken. Record the before and after counts and coverage in the commit message and the PR.

## Files to Change

**Moved (20):** the 16 sources and 4 DTOs in the Step 1 commands.

**Imports only, sources (13), under `backend/src/bank/`:**
- `bank.module.ts` — 5 imports and 3 re-exports
- `bank-module.loader.ts` — 3 type imports
- `bank-routes.module.ts` — 2 controller imports
- `occurrence-response.ts` — `bill-schedule` types
- `calendar/calendar.query.ts`, `calendar/calendar.service.ts` — `bill-schedule`
- `provider-bills/provider-bill-payment.service.ts` — `bill-payment-undo`, `bill-payment.writer`, `bill-schedule`, `payment-body`, `pay-occurrence.dto`
- `provider-bills/provider-bill-payments.controller.ts` — `bill-history.service` (type), `pay-occurrence.dto`
- `provider-bills/provider-bill.resolver.ts` — `bill-schedule`
- `provider-bills/provider-bill.service.ts` — `bill-shared`
- `transactions/transaction.service.ts` — `bill-conflicts`
- `transfers/transfer-pair-guards.ts` — `bill-conflicts`
- `transfers/transfer-pair.writer.ts` — `bill-payment-amount-sync`

**Imports only, tests (12), under `backend/tests/`:**
- `bank/bank-module.loader.spec.ts`
- `bank/calendar.occurrences.spec.ts`
- `bank/calendar/calendar.service.spec.ts`
- `bank/provider-bills/provider-bill.schedule.spec.ts`
- `bank/bills/bill-conflicts.spec.ts`
- `bank/bills/bill-history.spec.ts`
- `bank/bills/bill-payment.writer.spec.ts`
- `bank/support/bill-payment-writer.fake-database.ts`
- `bank/support/calendar.fixtures.ts`
- `database/integration/bill-payments.races.integration-spec.ts`
- `database/integration/bill-payments.writes.integration-spec.ts`
- `database/integration/support/bill-payments-setup.ts`

## CI Checks
- `backend`: `yarn coverage` (CI job: `backend_tests`)
- `backend`: `yarn test:integration` (CI job: `backend_integration`)
- `backend`: `yarn lint` (CI job: `backend_checks`)
- `backend`: `yarn build` (CI job: `backend_build`)
- `backend`: `yarn typecheck` (CI job: `backend_typecheck`)

## Notes
- Renames only need git's default 50% similarity. Small files such as `bill-response.ts` land around 78% from the import rewrites alone; that is expected.
- `bills/` and `provider-bills/` import each other (for example `bill-schedule` and `provider-bill.schedule`). This exists today; do not try to untangle it here.
- No doc outside `docs/agents/issues/` names a moved path today. The "flat `src/bank/`" remark in `docs/agents/contributing.md` stays true until #318, so leave it.
- No endpoint, auth, input-handling or cache-header change, so no `security`, `data-access` or `cache` review is needed.
- If a file turns out to have a clearly better owner, it may go elsewhere, provided the PR records the change.
