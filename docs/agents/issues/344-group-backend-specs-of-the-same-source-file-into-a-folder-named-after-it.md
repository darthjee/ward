## Description

Spun off from #300, which introduced this convention and applied it to `mail`: when a source file has two or more specs, they go in a folder named after it.

- The folder is `backend/tests/<module>/[<concern>/]<file>/`, named exactly like the source file without `.ts` (for example `mail.service/`).
- The spec file names do not change.
- A source file with a single spec gets no folder.

Apply it to the remaining source files that have several specs, all in `auth` and `bank`. #300 and #342 are both merged, so nothing blocks this issue.

## Matching rule

A spec belongs to a source file when both are in the same mirrored folder and:

- **By name:** the spec is named `<file>[.<topic>].<kind>.ts`, such as `auth.service.recovery.spec.ts` for `auth.service.ts`. When several source files match, the longest name wins: `owner-context.guard.spec.ts` belongs to `owner-context.guard.ts`, not to `owner-context.ts`.
- **Integration specs only:** the spec may also drop the source file's type suffix, as long as it calls that file's class directly. For example, `ledger.integration-spec.ts` belongs to `ledger.query.ts`.

Any other spec stays where it is, including specs named after a route or a behavior.

## Affected source files

24 folders, 75 spec files. Recheck the list before starting.

Matched by name (19 folders, 65 specs):

| Source file | Specs |
|---|---|
| `auth/auth.controller` | 8 |
| `auth/auth.service` | 3 |
| `auth/account/account.service` | 3 |
| `auth/admin/admin.controller` | 4 |
| `auth/admin/admin.service` | 3 |
| `auth/device-authorization/authorization-request.controller` | 4 |
| `auth/device-authorization/authorization-request.service` | 5 |
| `auth/organizations/organization.controller` | 4 |
| `auth/password-recovery/password-reset.service` | 2 |
| `auth/sessions/session.service` | 2 |
| `bank/account-types/debt-account.handler` | 2 |
| `bank/account-types/schedule-fields` | 2 |
| `bank/accounts/account.service` | 5 |
| `bank/bills/bill-payment.writer` | 2 |
| `bank/reconciliations/reconciliation.service` | 3 |
| `bank/transactions/transaction.service` | 5 |
| `bank/transfer-links/transfer-link.writer` | 2 |
| `bank/transfers/transfer-locks` | 3 |
| `bank/transfers/transfer-pair.writer` | 3 |

Unit spec plus integration spec (5 folders, 10 specs):

| Source file | Specs |
|---|---|
| `bank/accountant/accountant-charges.query` | 2 |
| `bank/provider-bills/provider-bills-summary.query` | 2 |
| `bank/transactions/ledger.query` | 2 |
| `bank/transactions/payment-generated.query` | 2 |
| `bank/transfers/transfer-counterpart.query` | 2 |

## Specs that stay where they are

- The five `auth.controller.*` e2e specs in `auth/account/`, `auth/password-recovery/` and `auth/sessions/`: they live in the concern folder of the route they drive.
- `core/owner/owner-context*.spec.ts`: they test two different source files, so `core` has nothing to move.
- `bank/reconciliations/reconciliation.balances.integration-spec.ts`: it mainly tests `AccountBalancesQuery` and `LedgerQuery`.
- `bank/transfers/transfer-pair.integration-spec.ts`: it drives `TransactionService`, not the pair writer directly.
- `bank/provider-bills/provider-bills.integration-spec.ts`: it drives `ProviderBillService`, not `provider-bills.controller.ts`.
- `bank/reconciliations/reconciliation.query.integration-spec.ts`: it is the only spec of `reconciliation.query.ts`, so it gets no folder.
- Integration specs named after a behavior, such as `bill-payments.races`, `bill-payments.writes`, `transfer-links` and `token-rotation`.

## Shared helper

Move `auth/device-authorization/authorization-request.service.test-support.ts` to `auth/support/`, keeping its name. The convention puts shared helpers in `support/`, and five of its seven importers already change in this issue.

## Documentation

- `docs/agents/contributing.md`: remove the "Transitional state" note and add the integration-spec part of the matching rule.
- `docs/agents/modules/auth.md`: update the paths of the moved specs, and the sentence saying the `auth.service` specs stay at the root.
- `docs/agents/modules/bank.md`: mention the per-source-file folders in the Tests section, linking to the general convention.
- Update comments that name a moved spec by path, such as the ones in `auth.service.recovery.spec.ts`. Comments that give only the file name stay valid.

## Scope

- Pure move: only renames, import-path updates, comments and documentation.
- Out of scope: renaming, merging or splitting specs, changing test behavior, moving source files, and moving any other helper.
- Use `git mv` so the file history is kept.
- Deliver as a single pull request. The change is mechanical, and the documentation is only correct once both modules are done.

## Edge cases

- `jest.mock` and `jest.requireActual` paths are strings: they go one level deeper, like the imports, and the typecheck does not cover them.
- Specs at the `auth` root import `./*.test-support.js` files that do not move, so those imports become `../`.

## Testing

- `yarn coverage` and `yarn test:integration` pass, with the same number of suites and tests as before the move.
- `yarn lint`, `yarn typecheck` and `yarn build` pass.
- The diff shows the specs as renames, with changes only to paths and comments.

## Alternatives considered

- **Match by name only:** simpler, but it would separate the unit and integration specs of the five `*.query` files.
- **Match by what each spec tests:** needs a judgement call for every e2e and integration spec, and many cover several classes.
- **Rename the integration specs to match their source file:** breaks the rule that spec file names do not change.
