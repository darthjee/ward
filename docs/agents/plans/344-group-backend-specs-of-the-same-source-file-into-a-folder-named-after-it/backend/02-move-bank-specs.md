# Move the bank specs

`git mv` each group below into its folder, keeping file names, and apply the path rewrite rule from [backend.md](../backend.md#path-rewrite-rule). For integration specs this includes `'../../database/integration/...'`, which becomes `'../../../database/integration/...'`.

In `schedule-fields.e2e-spec.ts`, `transfer-locks.e2e-spec.ts` and `transfer-locks.delete.e2e-spec.ts`, check both paths on every `jest.mock(..., () => jest.requireActual(...))` line by hand: `'../../../src/...'` becomes `'../../../../src/...'` and `'../support/...'` becomes `'../../support/...'`.

Comments in `bank` name moved specs by file name only, so they stay valid.

## Files to Change
All under `backend/tests/bank/`.

Matched by name:

- `account-types/debt-account.handler{,.update}.spec.ts` — to `account-types/debt-account.handler/` (2)
- `account-types/schedule-fields.spec.ts`, `account-types/schedule-fields.e2e-spec.ts` — to `account-types/schedule-fields/` (2)
- `accounts/account.service.{debt,investment,provider-expense,regular,regular.update}.spec.ts` — to `accounts/account.service/` (5)
- `bills/bill-payment.writer{,.undo-locks}.spec.ts` — to `bills/bill-payment.writer/` (2)
- `reconciliations/reconciliation.service{,.finish,.tick}.spec.ts` — to `reconciliations/reconciliation.service/` (3)
- `transactions/transaction.service.{ledger,linked-transfer,update,update-locks,write}.spec.ts` — to `transactions/transaction.service/` (5)
- `transfer-links/transfer-link.writer{,.unlink}.spec.ts` — to `transfer-links/transfer-link.writer/` (2)
- `transfers/transfer-locks.spec.ts`, `transfers/transfer-locks{,.delete}.e2e-spec.ts` — to `transfers/transfer-locks/` (3)
- `transfers/transfer-pair.writer{,.delete,.update-concurrency}.spec.ts` — to `transfers/transfer-pair.writer/` (3)

Unit spec plus integration spec:

- `accountant/accountant-charges.query.spec.ts`, `accountant/accountant-charges.integration-spec.ts` — to `accountant/accountant-charges.query/` (2)
- `provider-bills/provider-bills-summary.query.spec.ts`, `provider-bills/provider-bills-summary.integration-spec.ts` — to `provider-bills/provider-bills-summary.query/` (2)
- `transactions/ledger.query.spec.ts`, `transactions/ledger.integration-spec.ts` — to `transactions/ledger.query/` (2)
- `transactions/payment-generated.query.spec.ts`, `transactions/payment-generated.integration-spec.ts` — to `transactions/payment-generated.query/` (2)
- `transfers/transfer-counterpart.query.spec.ts`, `transfers/transfer-counterpart.integration-spec.ts` — to `transfers/transfer-counterpart.query/` (2)
