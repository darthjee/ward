# Move the sources and fix source imports

**Before changing anything**, run `yarn coverage` and `yarn test:integration` (commands in
[backend.md](../backend.md#ci-checks)) and note the suite and test counts of each, plus the coverage
percentages. The PR needs the before and after numbers.

Create `backend/src/bank/reconciliations/dto/` and `git mv` the 13 files, keeping their names. Then fix
the imports.

Inside the 12 files now in `reconciliations/`:

- Other moved files: unchanged (`./reconciliation-guards.js`, `./dto/reconciliation.dto.js`).
- Bank root files and entities: `./x.js` becomes `../x.js`, `./entities/x.js` becomes `../entities/x.js`.
- Core: `../core/…` becomes `../../core/…`.

Inside `reconciliations/dto/reconciliation.dto.ts`:

- `./field-validators.js` becomes `../../dto/field-validators.js`.
- `../../core/validation/parse-id.js` becomes `../../../core/validation/parse-id.js`.

In the 19 other source files, `./reconciliation-x.js`, `./reconciliation.query.js`,
`./reconciliation.service.js` and `./reconciliations.controller.js` become `./reconciliations/…`.
`bank.module.ts` has five imports **and** the `export { ReconciliationService } from …` re-export.

`import/order` is alphabetical and an error, so the new paths may need reordering. Use
`yarn eslint src tests --fix` in the container, then check that the diff holds only import lines.

Keep every `import type` as it is. `reconciliations.controller.ts`, `bank-routes.module.ts` and
`bank-module.loader.ts` must gain no value import of a service, writer or query, or the lazy `BankModule`
would load at boot.

Do not touch comments, formatting or code in the moved files, so Git keeps detecting renames.

## Files to Change
- `backend/src/bank/{reconciliations.controller,reconciliation.service,reconciliation.query,reconciliation-balance,reconciliation-conflicts,reconciliation-eligibility,reconciliation-guards,reconciliation-lifecycle.writer,reconciliation-response,reconciliation-ticks,reconciliation-ticks.writer,reconciliation-viewer}.ts` — move to `backend/src/bank/reconciliations/`, fix imports
- `backend/src/bank/dto/reconciliation.dto.ts` — move to `backend/src/bank/reconciliations/dto/`, fix imports
- `backend/src/bank/{bank.module,bank-routes.module,bank-module.loader}.ts` — import paths
- `backend/src/bank/{account.service,account.presenter,account-balances.query,account-reconciliation-guard}.ts` — import paths
- `backend/src/bank/{bill-payment.writer,bill-payment-undo-locks}.ts` — import paths
- `backend/src/bank/{transaction.writer,transaction-response,transaction-edit-rules,ledger.query}.ts` — import paths
- `backend/src/bank/{transfer.writer,transfer-pair.writer,transfer-pair-guards,transfer-locks}.ts` — import paths
- `backend/src/bank/{transfer-link.writer,counterpart-transaction.resolver}.ts` — import paths
