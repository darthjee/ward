# Issue: Split backend/src/bank into concern sub-folders

## Description

Spun off from #289. The project-wide goal is for each module's tests to mirror its source tree: `backend/tests/<module>/<concern>/` ↔ `backend/src/<module>/<concern>/`. Epic #277 grouped the Bank specs by concern, but `backend/src/bank/` is still flat.

Epic, to be split into one sub-issue per concern. Pure move/refactor: no behaviour change.

## Problem

`backend/src/bank/` holds about 85 flat files next to `dto/`, `entities/` and `account-types/`, while `backend/tests/bank/` is already grouped into ten concern folders. Because the source has no concern folders, `docs/agents/modules/bank.md#tests` has to define the test folders by hand, and `contributing.md` lists `src/bank` as a tolerated legacy layout. Finding a file in the flat folder is getting hard.

## Expected Behavior

- `backend/src/bank/<concern>/` exists for `accounts`, `bills`, `provider-bills`, `transactions`, `transfers`, `transfer-links`, `reconciliations`, `accountant` and `calendar` (`account-types/` already exists). Each concern holds its own files and its DTOs in `<concern>/dto/`.
- Only module-level and cross-concern files stay at the Bank root, together with the shared `entities/` and `dto/field-validators.ts`.
- Every Bank spec sits in the `tests/bank/` folder that mirrors its source file.
- The API, data, lazy loading and test results are exactly the same as before.
- `bank.md#tests` and `contributing.md` describe the Bank tests as mirroring the source.

## Solution

### Scope
**In scope**

- Moving every flat `backend/src/bank/*.ts` file into its concern folder (placement below), with `git mv` so history follows.
- Rewriting the relative imports this breaks, in `src/bank/**`, `tests/bank/**` (including `support/`), `tests/database/integration/**` and `src/app.module.ts`.
- Moving specs whose source file changes concern (or lands at the root), so the rule "`src/bank/<concern>/<file>.ts` is tested in `tests/bank/<concern>/`" holds when the work is done.
- Updating docs that point at moved source paths.

**Out of scope**

- Any behaviour, API, route, schema or migration change.
- `account-types/` already exists and already mirrors `tests/bank/account-types/`; it is not touched beyond import rewrites.
- `entities/` stays one shared folder at the Bank root (see *Placement*). Only `dto/field-validators.ts` stays in the root `dto/`.
- `tests/bank/support/` stays one folder that is not split by concern (as `bank.md#tests` already says).
- Splitting Bank into several NestJS modules (see *Alternatives*).
- Automated tooling that enforces the mirror (see *Keeping the mirror*).

### Placement
The map was built from two inputs: the test folder that already holds each file's spec, and the files that import it. A file used by several concerns, with no single owner, stays at the root.

| Folder | Files |
|---|---|
| **root** | `bank.module`, `bank-module.loader`, `bank-routes.module`, `bank-config.module`, `bank.config`, `settings.controller`, `currency`, `pagination`, `ledger-date`, `amount-input`, `mysql-errors`, `body-reference-errors`, `occurrence-generator`, `occurrence-response`, `account-fields` |
| `accounts/` | `accounts.controller`, `account.service`, `account.presenter`, `account-response`, `account-conflicts`, `account-refs`, `account-balances.query`, `account-schedule.validator`, `account-reconciliation-guard`, `paying-account.resolver` |
| `bills/` | `bills.controller`, `bill.service`, `bill-response`, `bill-conflicts`, `bill-schedule`, `bill-shared`, `bill-source.resolver`, `bill-history.service`, `bill-payments.controller`, `bill-payment.service`, `bill-payment.writer`, `bill-payment-amount-sync`, `bill-payment-undo`, `bill-payment-undo-locks`, `payment-body`, `payment-description` |
| `provider-bills/` | `provider-bills.controller`, `provider-bill.service`, `provider-bill-response`, `provider-bill-checks`, `provider-bill-conflicts`, `provider-bill-fields`, `provider-bill.resolver`, `provider-bill.schedule`, `provider-bills-summary.query`, `provider-bill-payments.controller`, `provider-bill-payment.service` |
| `transactions/` | `transactions.controller`, `transaction.service`, `transaction.writer`, `transaction-response`, `transaction-edit-rules`, `ledger.query`, `payment-generated.query` |
| `transfers/` | `transfers.controller`, `transfer.service`, `transfer.writer`, `transfer-body`, `transfer-conflicts`, `transfer-counterpart.query`, `transfer-description`, `transfer-destination.resolver`, `transfer-locks`, `transfer-pair-guards`, `transfer-pair.writer`, `transfer-response` |
| `transfer-links/` | `transfer-links.controller`, `transfer-link.writer`, `counterpart-transaction.resolver` |
| `reconciliations/` | `reconciliations.controller`, `reconciliation.service`, `reconciliation.query`, `reconciliation-balance`, `reconciliation-conflicts`, `reconciliation-eligibility`, `reconciliation-guards`, `reconciliation-lifecycle.writer`, `reconciliation-response`, `reconciliation-ticks`, `reconciliation-ticks.writer`, `reconciliation-viewer` |
| `accountant/` | `accountant.controller`, `accountant.service`, `accountant-charges.query` |
| `calendar/` | `calendar.controller`, `calendar.service`, `calendar.query`, `calendar-totals` |
| `account-types/` | unchanged |
| `entities/` | unchanged: one shared folder at the root, because entities are the cross-concern data model (relations between them; `Account` and `Transaction` are used by most concerns). TypeORM finds them with `dist/**/*.entity.js`, so moving them would not break loading either way. |
| `<concern>/dto/` | Each DTO moves to a `dto/` sub-folder of its concern (e.g. `accounts/dto/create-account.dto.ts`, `account-types/dto/debt-details.dto.ts`, `accountant/dto/mark-charges.dto.ts`), so DTO specs mirror their source while keeping the standard `dto/` folder. The shared `field-validators.ts` stays in a root `dto/`. |

Notes:

- `occurrence-response` stays at the root because bills, provider bills and calendar all use it. Its specs (currently in `tests/bank/calendar/`) move to the test root if they test that file directly.
- `account-fields` stays at the root because almost every concern imports it, and its spec is already at the test root.
- `payment-body`/`payment-description` go to `bills/`: the provider-bill payment service reuses them, which is a dependency from `provider-bills` on `bills` that already exists.
- Some cross-concern imports between concern folders are expected (e.g. `bills/` → `accounts/paying-account.resolver`). They are allowed, because this is one module.
- A sub-issue may move a file to another folder if implementing it shows a clearly better owner, provided it records the change in its PR.

### Sub-issue breakdown
Nine sub-issues, one per concern that moves (`account-types/` is already done). Each one moves the concern's source files and its DTOs (into `<concern>/dto/`), rewrites imports, re-homes any spec that no longer mirrors its source, and updates the docs that point at the moved paths.

They run **one after another, not in parallel**: every move edits `bank.module.ts`, `bank-routes.module.ts` and the shared `tests/bank/support/` imports, so parallel PRs would keep conflicting. The order starts with the concerns that have the fewest dependents and ends with the ones most imported:

1. `accountant/`
2. `calendar/`
3. `reconciliations/`
4. `transfer-links/`
5. `transfers/`
6. `transactions/`
7. `provider-bills/`
8. `bills/`
9. `accounts/`, which also rewrites `docs/agents/modules/bank.md#tests` and the transitional note in `docs/agents/contributing.md`, so they say the Bank test folders mirror `src/bank/<concern>/` (the placement rule becomes "mirror the source path") and drop `src/bank` from the list of tolerated legacy layouts.

### Lazy-loading boundary
`BankModule` is lazy: `bank-routes.module.ts` and the controllers are resident, and they reach services only through `BankModuleLoader` and `import type`. The move must keep that:

- Controllers keep using `import type` for anything from the lazy side; no value import of a service, writer or query may be added to a controller or to `bank-routes.module.ts`.
- `bank-module.loader.ts` and `bank.module.ts` stay at the root, so `import('./bank.module.js')` does not change.
- The existing `tests/bank/bank-lazy-loading.e2e-spec.ts` (the module is not loaded at boot and is loaded exactly once on the first bank request) is the guard. It must stay green in every sub-issue.

### Testing strategy
This is a pure move, so nothing new is tested. Each sub-issue proves that nothing changed:

- `yarn typecheck`, `yarn lint`, `yarn build` pass.
- The suite and test counts for unit/e2e and integration are the same before and after (the move adds no tests and removes none). The PR records both counts, as #261 did.
- Coverage percentages do not drop.
- The lazy-loading e2e spec passes (see above).
- Every rename shows up as a rename (`git mv`, similarity ≥ 90%) and not as a delete plus an add.

### Keeping the mirror
No automated guard (lint rule or script) is added here: no other module has one, and the convention is documented in `contributing.md`. If drift shows up later, that becomes its own issue.

### Alternatives considered
- **Leave `src/bank/` flat and let the doc define the test folders forever.** Rejected: it breaks the project-wide "tests mirror source" convention, and with about 85 files at the root, finding a file is getting hard.
- **Split Bank into one NestJS module per concern.** Rejected: Bank is a single lazy module, loaded once (see `architecture/modular-pattern.md`). Several modules would mean several lazy loaders, or a resident footprint, plus DI wiring across modules, for no gain within the 512 MB Render budget.
- **One big PR.** Rejected: hard to review, and a single conflict blocks everything. Splitting by concern keeps each diff reviewable.

### Backward compatibility & edge cases
- No runtime, API, data or cache change. Routes, `@CachePolicy` and Navi resources stay as they are.
- The compiled paths under `dist/bank/` change. Nothing outside the build looks them up: the entity glob is recursive, migrations live in `src/database/`, and no Dockerfile, script or config names a `src/bank` or `dist/bank` file.
- Docs that point at moved file paths (`docs/agents/modules/bank*.md`, `docs/agents/backend/routes/bank*.md`, `folder-structure.md`, `architecture/modular-pattern.md`, `environment-variables.md`) are updated by the sub-issue that moves the file.

### Performance, security, data & caching
Not applicable: the move changes no code paths, routes or data access. The one thing to watch is the lazy-loading boundary, which affects memory (see above).

## Benefits

- Bank follows the project-wide "tests mirror source" convention, so the placement rule is "mirror the source path" with no per-module table.
- Each concern is easier to find and review, and the size of each folder stays manageable.
- Removes one of the legacy layouts listed in `contributing.md`.
