# Migration and entity

Create `bank_credit_card_details`, copying `20261108120018-bank-create-debt-details.ts` and `debt-details.entity.ts`.

- Columns: `account_id int` (PK), `closing_day tinyint null`, `due_day tinyint null`, `bills_from date null`, `show_in_calendar boolean not null default true`, `paying_account_id int null`, plus `createdAtColumn()` / `updatedAtColumn()`. No owner columns.
- FKs: `fk_bank_credit_card_details_account_id` (`ON DELETE CASCADE`) and `fk_bank_credit_card_details_paying_account` (`ON DELETE SET NULL`), both to `bank_accounts.id`. No extra index (MySQL indexes FK columns).
- `down` drops the table.

Tests:

- Migration unit spec, copying `bank-create-investment-details-migration.spec.ts`.
- Integration: a `bank_credit_card_details` block in `bank-schema.account-details.integration-spec.ts` (columns, defaults, `itBehavesLikeAnAccountDetailsTable`, and `SET NULL` when the paying account is deleted).
- Integration: in `bank-schema.down.integration-spec.ts`, add a first `undoLastMigration()` that asserts the new table is gone, and update the test title.

## Files to Change

- `backend/src/database/migrations/20261226120032-bank-create-credit-card-details.ts` (new, class `BankCreateCreditCardDetails20261226120032`)
- `backend/src/bank/entities/credit-card-details.entity.ts` (new, `CreditCardDetails`)
- `backend/tests/database/migrations/bank-create-credit-card-details-migration.spec.ts` (new)
- `backend/tests/database/integration/bank-schema.account-details.integration-spec.ts`
- `backend/tests/database/integration/bank-schema.down.integration-spec.ts`
- `backend/tests/support/database/integration/test-data-source.ts` (`MIGRATIONS` and `ENTITIES`)
- `backend/tests/support/database/integration/bank-seed.ts` (`CREDIT_CARD_DETAILS`, `insertCreditCardDetails`)
