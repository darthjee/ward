# DTO, helpers and handler

- `CreditCardDetailsDto`: `closing_day` and `due_day` (`@IsOptional @IsInt @Min(1) @Max(31)`); `bills_from`, `show_in_calendar` and `paying_account_id` with the same decorators as `DebtDetailsDto`.
- `credit-card-details.ts` (pure helpers, like `debt-details.ts`): `CreditCardState` (`closingDay`, `dueDay` and `ScheduleState`), `CreditCardResponse`, `defaultCreditCardState`, `creditCardStateOf`, `mergeCreditCardState` (copies the two days plus `SCHEDULE_COPIED_FIELDS`, then `applyBillsFromLifecycle`), `assertCreditCardPairs`, `serializeCreditCardState` (uses `serializeScheduleFields`).
- `CreditCardAccountHandler`: `type = 'credit_card'`, `carriesLedger = true`, `hasSchedule = true`.
  - `validateAccount`: 400 `opening_balance must be 0 on credit_card accounts`.
  - `validateCreate` / `validateUpdate`: merge, then assert the pair. No rescale on currency change (no stored amounts).
  - `loadDetails`: one `In(accountIds)` query plus `withPayingAccounts`.
  - `saveDetails`: always writes the row, with defaults when there is no nested object.
- JSDoc on all public members.

Unit specs: defaults, merge and clearing, paired-day rules (including clearing one stored day), `bills_from` first enable, kept on clear and explicit `null`, days 29-31 stored unchanged, opening balance, serialization and `loadDetails` with no ids.

## Files to Change

- `backend/src/bank/account-types/dto/credit-card-details.dto.ts` (new)
- `backend/src/bank/account-types/credit-card-details.ts` (new)
- `backend/src/bank/account-types/credit-card-account.handler.ts` (new)
- `backend/tests/bank/account-types/credit-card-details.spec.ts` (new)
- `backend/tests/bank/account-types/credit-card-account.handler.spec.ts` (new)
