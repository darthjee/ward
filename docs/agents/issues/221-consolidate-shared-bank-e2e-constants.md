# Issue: Consolidate shared bank e2e constants

## Description

Part of #211 (reduce spec file size). Split out of #215, which kept its own scope to the bills spec and reused the existing support homes without consolidating them.

Owner: backend agent (test-only refactor inside `backend/src/bank/tests/`; no production code, data, caching or memory impact).

## Problem

Several values used by the bank e2e specs are declared again in many files instead of being imported from one place. All the copies are identical and all of them live under `backend/src/bank/tests/`. No copy exists elsewhere in `backend/src/`.

Current inventory (after #215 was merged):

| Value | Where it is declared today |
| --- | --- |
| `CONTEXTS` (`[['Personal', null], ['organization', ALICE_ORG]]`) | Locally in `accountant`, `calendar`, `debt-accounts`, `investment-accounts`, `provider-bills`, `provider-expense-accounts`, `schedule-fields`, `transfers` (`*.e2e-spec.ts`); exported by `support/reconciliation-e2e.ts` |
| `uniqueName` | Locally in `accountant`, `bill-payment-undo-locks`, `calendar`, `debt-accounts`, `investment-accounts`, `org-roles`, `provider-bills`, `provider-expense-accounts`, `schedule-fields`, `transfers`; privately in `support/reconciliation-e2e.ts` and `support/account-type-e2e.ts`; exported by `support/bill-payments.fixtures.ts` |
| `Body` (`Record<string, unknown>`) | Locally in `accountant`, `calendar`, `debt-accounts`, `investment-accounts`, `org-roles`, `provider-bills`, `provider-expense-accounts`, `schedule-fields`, `transfers`; exported by both `support/reconciliation-e2e.ts` and `support/account-type-e2e.ts` |
| `ACCOUNT_NOT_FOUND` | Locally in `schedule-fields.e2e-spec.ts`; exported by `support/bill-payments.fixtures.ts` |
| `CURRENCY_MISMATCH` | Locally in `schedule-fields.e2e-spec.ts` and `bills.crud.e2e-spec.ts` |

Re-export chain today: `reconciliation-e2e.ts` → `bill-payments.fixtures.ts` (re-exports `CONTEXTS` and `Body`) → `bills.fixtures.ts` (re-exports `ACCOUNT_NOT_FOUND`, `CONTEXTS`, `uniqueName` and `Body`).

The only support homes that exist are domain-specific (reconciliation, bill payments, bills, account types), so specs from unrelated domains would have to import these values from one of those modules.

## Expected

- Each of these values has exactly one declaration in `backend/src/`, in `support/bank-e2e.ts`.
- No support module re-exports them.
- No test is deleted or changed in behaviour, and no test input changes.
- `docker-compose run ward_tests yarn coverage`, `docker-compose run --rm ward_tests yarn test:integration` and `docker-compose run ward_tests yarn lint` are green.

## Solution

### New module: `backend/src/bank/tests/support/bank-e2e.ts`

The name follows the existing `*-e2e.ts` naming used for shared e2e helpers (`reconciliation-e2e.ts`, `account-type-e2e.ts`). `*.fixtures.ts` is kept for domain fixtures. The module holds only these values:

- `Body`: `export type Body = Record<string, unknown>;` (keep the doc comment from `account-type-e2e.ts`)
- `CONTEXTS`: `export const CONTEXTS: Array<[string, number | null]>`, with the same value as today
- `uniqueName`: `export const uniqueName = (label: string): string => ...`, with the same body as today
- `ACCOUNT_NOT_FOUND` and `CURRENCY_MISMATCH`, with the same bodies as today

It imports only `ALICE_ORG` from `./build-bank-test-app.js`. That keeps it a leaf module, so it cannot create an import cycle with the other support files.

### Drop the re-exports

- `reconciliation-e2e.ts`, `account-type-e2e.ts`, `bill-payments.fixtures.ts` and `bills.fixtures.ts` import what they use from `bank-e2e.ts` and **stop re-exporting** these values.
- Every consumer imports them directly from `./support/bank-e2e.js`. This includes the reconciliation, lock and `bills.*` specs that use the re-exports today.
- Every local declaration in the specs listed above is replaced with an import.

## Scope

In scope:

- Every declaration listed in the inventory above, including `org-roles`, `bill-payment-undo-locks`, `bills.crud` and `support/account-type-e2e.ts`.
- Import-line changes in every spec that uses the re-exports today.

Out of scope:

- Changing the values. `CONTEXTS` stays tied to `ALICE_ORG`, and every error body keeps its exact shape.
- Constants that already have a single declaration (`NOT_FOUND_BODY`, `UNIFORM_404`, `UNIFORM_403`).
- Test helpers outside `backend/src/bank/tests/` (`core`, `auth`, `database`). None of them duplicates these values, and `CONTEXTS` is bank-specific.
- Any further splitting of spec files. That is handled by the other #211 sub-issues.

## Alternatives considered

- **Put the values in `support/build-bank-test-app.ts`** (it already owns `ALICE_ORG` and `NOT_FOUND_BODY`). Rejected: that file is the app builder (242 lines). A separate small module keeps it focused and gives a clear home for spec-level constants.
- **Keep the re-exports** for smaller diffs. Rejected: they keep the chained indirection, and specs would keep importing shared constants from unrelated domain modules, which is the problem this issue fixes.
- **A cross-module `backend/src/test-support/` module.** Rejected: there is no duplication outside bank, and `CONTEXTS` depends on the bank test app's `ALICE_ORG`.

## Edge cases

- `bank-e2e.ts` must not import from any other support file except `build-bank-test-app.ts`, to avoid cycles.
- Specs that now import `Body` both locally and from a fixtures module must keep a single import, so there is no duplicate identifier.
- ESLint import ordering and unused-import rules apply to every touched file.

## Testing strategy

- The number of tests and suites stays the same before and after (compare the Jest summary from `yarn coverage` and `yarn test:integration`).
- A grep check across `backend/src/` finds exactly one declaration each of `CONTEXTS`, `uniqueName`, `Body`, `ACCOUNT_NOT_FOUND` and `CURRENCY_MISMATCH`, all in `support/bank-e2e.ts`.
