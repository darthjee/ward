## Description

Part of Epic #297 (split `backend/src/bank/` into concern sub-folders that mirror `backend/tests/bank/<concern>/`). This sub-issue moves the **accountant** concern into `backend/src/bank/accountant/`, and its DTOs into `backend/src/bank/accountant/dto/`.

Pure move/refactor: no behaviour, API, route, schema or migration change.

## Sequencing

This is the first of the nine moves (#310 → #311 → #312 → #313 → #314 → #315 → #316 → #317 → #318); it has no prerequisite. The later moves wait for it, because each one edits the shared `bank.module.ts`, `bank-routes.module.ts` and `tests/bank/support/` imports. The chain is recorded as native GitHub "blocked by" links (#311 is blocked by #310, and so on up to #318).

## Files to move

Into `backend/src/bank/accountant/`:

- `accountant.controller.ts`
- `accountant.service.ts`
- `accountant-charges.query.ts`

Into `backend/src/bank/accountant/dto/` (from `backend/src/bank/dto/`):

- `accountant-charges-query.dto.ts`
- `mark-charges.dto.ts`

## Files whose imports change

Source:

- `backend/src/bank/bank-routes.module.ts` (`AccountantController`)
- `backend/src/bank/bank-module.loader.ts` (`AccountantService` type)
- `backend/src/bank/bank.module.ts` (`AccountantService`, `AccountantChargesQuery`)
- The five moved files themselves:
  - Imports that leave the concern gain one `../` (e.g. `../core/…` → `../../core/…` and, in the DTOs, `../../core/…` → `../../../core/…`; `./currency`, `./entities/transaction.entity`, `./transaction-response`, `./bank-module.loader` → `../…`).
  - The two DTOs' `./field-validators.js` becomes `../../dto/field-validators.js` (it stays in `src/bank/dto/`).
  - Imports between the moved files stay unchanged (`./accountant-charges.query.js`, `./accountant.service.js`, `./dto/accountant-charges-query.dto.js`, `./dto/mark-charges.dto.js`).

Tests:

- `backend/tests/bank/accountant/`: `accountant-charges.query.spec.ts`, `accountant-dtos.spec.ts`, `accountant.controller.spec.ts`, `accountant.service.spec.ts`, `accountant.mark.e2e-spec.ts`, `accountant.preview.e2e-spec.ts`, `accountant.transactions.e2e-spec.ts`
- `backend/tests/bank/bills/`: `bill-payment-transfers.e2e-spec.ts`, `bill-payment-undo-locks.e2e-spec.ts`, `bill-payments.history.e2e-spec.ts`, `bill-payments.pay-races.e2e-spec.ts`, `bill-payments.pay.e2e-spec.ts`, `bill-payments.per-bill.e2e-spec.ts`, `bill-payments.undo.e2e-spec.ts`
- `backend/tests/bank/org-roles.e2e-spec.ts`, `backend/tests/bank/bank-module.loader.spec.ts`
- `backend/tests/bank/support/in-memory-accountant-charges.query.ts`
- `backend/tests/database/integration/accountant-charges.integration-spec.ts`

Every spec of the moved files is already in `tests/bank/accountant/`, so no spec moves. No doc, agent file or Navi config names these files, so no doc update is needed.

## Precedent for the later moves

As the first move, this PR sets the pattern that #311 to #318 copy:

- **Import style:** plain relative imports with the `.js` suffix, as today. No path aliases are introduced.
- **Baseline:** the PR description records the suite and test counts for unit/e2e and for integration, and the four coverage percentages (statements / branches / functions / lines), both before and after the move, in the same shape #261 used. Each later move compares against the numbers its predecessor's PR recorded.

## Rules

- Use `git mv`, so every move shows up as a rename (similarity ≥ 90%), not as a delete plus an add.
- Rewrite every relative import this breaks: in `src/bank/**`, `src/app.module.ts`, `tests/bank/**` (including `support/` and the `*.test-support.ts` fixtures) and `tests/database/integration/**`.
- Every spec of a moved file must sit in `tests/bank/accountant/` (the mirror rule). Move any that sit elsewhere, except a spec that also covers files staying at the root or in other concerns.
- These stay where they are: the module-level and cross-concern files at the Bank root (`bank.module`, `bank-module.loader`, `bank-routes.module`, `bank-config.module`, `bank.config`, `settings.controller`, `currency`, `pagination`, `ledger-date`, `amount-input`, `mysql-errors`, `body-reference-errors`, `occurrence-generator`, `occurrence-response`, `account-fields`), the shared `entities/` folder and `dto/field-validators.ts`.
- Lazy-loading boundary: controllers and `bank-routes.module.ts` keep using `import type` for anything on the lazy side (services, writers, queries). Add no value import of these.
- If implementing this shows a clearly better owner for a file, it may move elsewhere, provided the PR records the change.
- Update docs that point at the moved source paths (e.g. `docs/agents/modules/bank*.md`, `docs/agents/backend/routes/bank*.md`, `docs/agents/folder-structure.md`, `docs/agents/architecture/modular-pattern.md`, `docs/agents/environment-variables.md`).

## Acceptance criteria

- `yarn typecheck`, `yarn lint` and `yarn build` pass.
- The suite and test counts for unit/e2e and integration are the same before and after; the PR records both counts.
- Coverage percentages do not drop.
- `tests/bank/bank-lazy-loading.e2e-spec.ts` passes.
- No `.ts` file of this concern is left flat in `backend/src/bank/`.

## Owner

**backend** agent.
