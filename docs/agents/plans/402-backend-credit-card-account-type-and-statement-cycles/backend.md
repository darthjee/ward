# Backend plan: credit-card account type and statement cycles

## Overview

Follow the existing account-type extension pattern: migration and entity, then DTO, pure helpers and handler, then registration and e2e coverage. All work is inside `backend/`.

## Context

- `AccountService` is type-agnostic: it talks to `AccountTypeHandler`s through `AccountTypeRegistry`. It needs no change.
- Debt (`debt-account.handler.ts`, `debt-details.ts`) is the template for the schedule fields. `schedule-fields.ts`, `AccountScheduleValidator`, `PayingAccountResolver` and `withPayingAccounts` are reused unchanged.
- Investment (`investment-account.handler.ts`) is the template for the zero opening balance rule.
- `accounts.type` is `varchar(32)`, so no change to `bank_accounts` is needed.

Resolved decisions:

| Topic | Decision |
|---|---|
| Ledger | `carriesLedger = true`: transactions and reconciliations work with no further change. |
| Schedule check | `hasSchedule = true`: the paying account is validated when sent, or when the currency changes under a stored one. |
| Day pair | Checked in the handler on the merged state: `(closingDay === null) !== (dueDay === null)` answers 400. |
| `bills_from` | Reuse `applyBillsFromLifecycle` (keyed on `dueDay`, which is equivalent because the days are paired). An explicit `bills_from: null` while enabling stays `null`. |
| Days 29-31 | Stored as sent. Month-end clamping happens at occurrence generation (#403). No date logic here. |
| Opening balance | `validateAccount` throws 400 when `openingBalance !== 0n`. With a statement on the account, the existing anchor lock answers 409 first (same as investment). |
| Transfers | `TRANSFER_ACCOUNT_TYPES` stays unchanged, so manual transfers and transfer links do not accept cards. See Notes. |
| Bills and Calendar | `BILL_SOURCE_TYPES` and `BillSourceResolver` stay unchanged (#403). |

## Steps

1. [Migration and entity](backend/01-migration-and-entity.md)
2. [DTO, helpers and handler](backend/02-dto-helpers-handler.md)
3. [Registration and e2e coverage](backend/03-registration-and-e2e.md)

## CI Checks

See `.circleci/config.yml`.

```bash
docker-compose run --rm ward_tests yarn coverage          # backend_tests
docker-compose run --rm ward_tests yarn test:integration  # backend_integration
docker-compose run --rm ward_tests yarn lint              # backend_checks (lint_fix to auto-fix)
docker-compose run --rm ward_tests yarn build             # backend_build
docker-compose run --rm ward_tests yarn typecheck         # backend_typecheck
```

Verify the migration against the dev database (build first, the data source reads `dist/`):

```bash
docker-compose run --rm ward_app yarn migration:run
docker-compose run --rm ward_app yarn migration:revert
docker-compose run --rm ward_app yarn migration:run
```

While `make dev-up` is running, use `docker-compose exec ward_app ...` instead.

## Notes

- Data-access review is expected for the migration, entity and FK/cascade behavior.
- Open scope question: neither #402 nor #403 says whether cards can take part in manual transfers or transfer links (`docs/agents/modules/bank/transfers.md` lists only `regular`, `debt`, `investment`). This plan leaves them out. #403 creates a `bank_transfers` pair for card payments, so it must check that the transfer read, edit and delete paths behave for a card leg (`transfer.service.ts` and `counterpart-transaction.resolver.ts` check `TRANSFER_ACCOUNT_TYPES`).
- For the architect (docs are not part of these steps):
  - Response shape: `credit_card: { closing_day, due_day, bills_from, show_in_calendar, paying_account: { id, name } | null }`. The request takes `paying_account_id`.
  - Errors: 400 for a single day, a day out of range, a non-zero opening balance or a foreign nested object; 422 `ACCOUNT_NOT_FOUND` / `CURRENCY_MISMATCH` for the paying account; 409 `ACCOUNT_ARCHIVED`.
  - New table `bank_credit_card_details`.
  - Cards are not transfer counterparties and not yet bill sources.
  - The permanent docs listed in the issue must land in the same PR (an acceptance criterion).
