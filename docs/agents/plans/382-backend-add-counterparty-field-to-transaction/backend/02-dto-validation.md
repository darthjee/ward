# DTO validation and the `COUNTERPARTY_MAX_LENGTH` constant

Accept `counterparty` on both `POST` and `PATCH`, trimmed, blank → `null`, over 255 characters →
400 — the `trimToNull` pattern already used for `Account#bankName` / `branch` / `accountNumber`,
**not** `description`'s `trimString` + `IsNotEmpty` (which rejects blank instead of nulling it)
and not plain `notes` (untrimmed). Add a new constant even though its value matches
`DESCRIPTION_MAX_LENGTH` today, so the two bounds can move independently later.

## Files to Change

- `backend/src/bank/dto/field-validators.ts` — add
  `export const COUNTERPARTY_MAX_LENGTH = 255;` next to `DESCRIPTION_MAX_LENGTH` /
  `NOTES_MAX_LENGTH`, with a one-line doc comment ("Longest accepted transaction counterparty
  (`VARCHAR(255)`).").
- `backend/src/bank/transactions/dto/create-transaction.dto.ts` — add, after `notes`:
  ```ts
  @Transform(trimToNull)
  @IsOptional()
  @IsString()
  @MaxCodePoints(COUNTERPARTY_MAX_LENGTH)
    counterparty?: string | null;
  ```
  Import `COUNTERPARTY_MAX_LENGTH` and `trimToNull` from `../../dto/field-validators.js`
  (`trimToNull` is not yet imported in this file; `Transform` is already imported).
- `backend/src/bank/transactions/dto/update-transaction.dto.ts` — the same block, added after
  `notes`; same imports to add (both already import `COUNTERPARTY_MAX_LENGTH`'s siblings from
  `field-validators.js`, just extend the named import list).
- `backend/tests/bank/transactions/transaction-dtos.spec.ts` — mirror
  `tests/bank/accounts/account-dtos.spec.ts`'s `bank_name`/`branch` cases (e.g. `bank_name: '  '`
  → `null`, `branch: ' 0001 '` → `'0001'`): for `create()`, add `counterparty: '  '` to the
  "accepts a valid body" case and assert `counterparty: null` in the `toMatchObject`, plus a
  trimmed non-blank value case (e.g. `counterparty: '  Jane Doe  '` → `'Jane Doe'`); add a
  `['256-character counterparty', { counterparty: 'c'.repeat(256) }]` row to the existing
  `it.each` 400 table (next to the `256-character description` row). For `update()`, add the
  same 256-character row to its `it.each` table, plus a case asserting `counterparty: null` is
  accepted (unlike `null date`/`null amount`, which 400 via `IsOptionalNonNull`).
