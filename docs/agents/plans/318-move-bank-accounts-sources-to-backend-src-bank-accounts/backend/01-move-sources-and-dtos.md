# Move the sources and DTOs

**Before moving anything**, with #317 merged, run `yarn coverage` and `yarn test:integration`, and write down the suite counts, test counts and coverage percentages. Step 04 compares against them.

Then `git mv` the files below and rewrite every import this breaks. Change nothing but import paths.

How paths change inside the moved files:

- `accounts/*.ts`: files that stay at the Bank root and sibling concerns gain one `../` (`./currency.js` becomes `../currency.js`, `./reconciliations/...` becomes `../reconciliations/...`, `./account-types/...` becomes `../account-types/...`). `../core/...` becomes `../../core/...`. Imports between moved account files and `./dto/<account dto>` stay as they are.
- `accounts/dto/*.ts`: `./field-validators.js` becomes `../../dto/field-validators.js`, the nested DTOs become `../../account-types/dto/...`, and `../../core/...` becomes `../../../core/...`.
- `account-types/dto/*.ts`: the same for `field-validators` and `core`; `../entities/...` becomes `../../entities/...`.

`import/order` sorts by path, so rewritten imports may need reordering: run `yarn lint_fix`, then check that it touched only import lines.

Keep the lazy-loading boundary. `accounts.controller.ts`, `bank-module.loader.ts` and `bank-routes.module.ts` keep `import type` for services, writers and queries. The controller and DTO value imports they already have are fine.

## Files to Change

Move to `backend/src/bank/accounts/`:

- `backend/src/bank/accounts.controller.ts`
- `backend/src/bank/account.service.ts`
- `backend/src/bank/account.presenter.ts`
- `backend/src/bank/account-response.ts`
- `backend/src/bank/account-conflicts.ts`
- `backend/src/bank/account-refs.ts`
- `backend/src/bank/account-balances.query.ts`
- `backend/src/bank/account-schedule.validator.ts`
- `backend/src/bank/account-reconciliation-guard.ts`
- `backend/src/bank/paying-account.resolver.ts`

Move to `backend/src/bank/accounts/dto/`:

- `backend/src/bank/dto/create-account.dto.ts`
- `backend/src/bank/dto/update-account.dto.ts`
- `backend/src/bank/dto/list-accounts-query.dto.ts`

Move to `backend/src/bank/account-types/dto/`:

- `backend/src/bank/dto/debt-details.dto.ts`
- `backend/src/bank/dto/investment-details.dto.ts`
- `backend/src/bank/dto/provider-expense-details.dto.ts`

Rewrite imports only, in `backend/src/bank/`:

- `bank.module.ts` — four imports and the `AccountService` re-export
- `bank-module.loader.ts`, `bank-routes.module.ts`, `occurrence-response.ts`, `account-fields.ts`
- `account-types/`: `debt-details.ts`, `debt-account.handler.ts`, `investment-details.ts`, `investment-account.handler.ts`, `provider-expense-details.ts`, `provider-expense-account.handler.ts`, `provider-bill-rescale.ts`, `schedule-fields.ts` (the nested DTOs become `./dto/...`)
- `bills/`: `bill.service.ts`, `bill-history.service.ts`, `bill-payment.service.ts`, `bill-payment.writer.ts`, `bill-payment-undo.ts`, `bill-schedule.ts`, `bill-response.ts`, `bill-shared.ts`
- `calendar/calendar.query.ts`
- `provider-bills/`: `provider-bill.service.ts`, `provider-bill.resolver.ts`, `provider-bill-payment.service.ts`
- `reconciliations/`: `reconciliation.service.ts`, `reconciliation-guards.ts`, `reconciliation-lifecycle.writer.ts`, `reconciliation-viewer.ts`
- `transactions/transaction.service.ts`
- `transfers/`: `transfer.service.ts`, `transfer.writer.ts`
