# Classification on write paths

Accept `classification` on transaction `POST`/`PATCH` and set it on transfers.

- DTOs: optional field with `@IsOptionalNonNull()` and `@IsIn(...)`, so `null` and unknown values
  answer `400`. Do not add it to the transfer or link DTOs (strict bodies already reject it).
- A classification sent for a non-investment account answers `400 VALIDATION_FAILED` (explicit
  code), after the ownership `404` (account and, on `PATCH`, transaction) and before the category
  `422`, the role `403` and the archived `409`.
- Create: investment rows store the value sent, else `other`; other accounts store `NULL`.
- Edit: add `classification` to `TransactionEdit`; `undefined` keeps the stored value through the
  existing `definedFields` merge. This covers both `TransactionWriter` and `TransferPairWriter`.
  The mirrored edit only sets the counterpart's amount, so its value is kept.
- Lock matrix unchanged: a cleared row may change its classification.
- `TransferWriter#writePair`: investment source leg `withdrawal`, investment destination leg
  `application`, other legs `NULL`. This also covers scheduled transfers.
- Link/unlink and bill payments: no code change; cover by tests.
- Move `editOf`/`plainEdit`/`linkedEdit` to a new file to keep the service under 300 lines.
- No sign/classification validation.

Tests: every row of the write-paths table, including investment-to-investment, a scheduled-sweep
pair, link, unlink and a mirrored edit; negative `application` accepted; cleared-row edit;
archived `409`; the `400` cases and their order.

Relies on:
- [model.md: Write paths](../../../specs/investment-valuation-history/model.md#write-paths)
- [api.md: Classification on transactions](../../../specs/investment-valuation-history/api.md#classification-on-transactions)
- [security.md: Archived accounts and locks](../../../specs/investment-valuation-history/security.md#archived-accounts-and-locks)

## Files to Change
- `backend/src/bank/transactions/dto/create-transaction.dto.ts` — optional `classification`.
- `backend/src/bank/transactions/dto/update-transaction.dto.ts` — optional `classification`.
- `backend/src/bank/transactions/transaction-edit-input.ts` — new: edit builders moved from the service, plus the non-investment check.
- `backend/src/bank/transactions/transaction.service.ts` — create default, check, use the moved helpers.
- `backend/src/bank/transactions/transaction-edit-rules.ts` — `TransactionEdit.classification`.
- `backend/src/bank/transfers/transfer.writer.ts` — classification per leg.
- `backend/tests/bank/transactions/` — DTO, service and new e2e classification specs.
- `backend/tests/bank/transfers/transfer.writer.spec.ts` and transfer e2e specs — leg values.
- `backend/tests/bank/transfer-links/`, `backend/tests/bank/transfer-schedules/` — preservation and sweep cases.
