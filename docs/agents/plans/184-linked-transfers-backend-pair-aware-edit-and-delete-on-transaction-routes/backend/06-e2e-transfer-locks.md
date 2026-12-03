# e2e transfer-locks spec

Add `backend/src/bank/tests/transfer-locks.e2e-spec.ts`. It exercises the real routes against the
in-memory bank app and checks the contract the merged frontend consumes.

## Setup

- `buildBankTestApp`, with the same `jest.mock` lines as `transaction-locks.e2e-spec.ts` (ledger,
  payment-generated, account-balances, reconciliation and transfer-counterpart fakes).
- Create fixtures through #183's route: `POST ${base(orgId)}/accounts/:sourceId/transfers.json`
  with `{ destination_account_id, amount, date }`.
- Tick and clear sides through `reconciliationClient` (`support/reconciliation-e2e.ts`:
  `.open()`, `.ticks()`, `.finish()`).
- Roles come from `support/owner-matrix.ts` (`seedOrgRoles`, `ORG_MEMBERS`).

## Scenarios

- A mirrored `PATCH amount` from the source side and from the destination side: both rows are
  updated, and each account's ledger balance reflects the change.
- `PATCH date` / `description` / `notes` changes one side only.
- Sign flip: `400` with body `code: 'TRANSFER_DIRECTION_FIXED'`, and a message containing
  "direction".
- Zero amount: `400` with `code: 'VALIDATION_FAILED'` and message "amount of a transfer must not be
  zero".
- Lock matrix, for both mirrored amount and delete:
  - one side ticked and the other cleared;
  - both cleared → `TRANSACTION_CLEARED`;
  - only the counterpart cleared → `TRANSFER_COUNTERPART_CLEARED`.
- An unchanged amount on a cleared pair answers 200.
- Moving the date out of range unticks the edited side. The counterpart's tick survives.
- An archived counterpart answers `409 ACCOUNT_ARCHIVED` on a mirrored edit and on a delete. The
  same counterpart allows a `description` edit.
- `DELETE` from either side: both rows disappear from both ledgers and the `transfers` repo is
  empty.
- Roles: a `user` edits (200), a `user` delete answers 403, and an `admin` delete succeeds.
- Response shape: the `PATCH` response's `transfer` is exactly
  `{ id, counterpart: { transaction_id, account_id, account_name, account_type, account_archived, cleared } }`.
- Unlinked regression: one unlinked edit and one unlinked delete behave as before.

## Files to Change

- `backend/src/bank/tests/transfer-locks.e2e-spec.ts` — new.
- `backend/src/bank/tests/support/*` — only if a small fixture helper (for example
  `createTransfer`) is needed. Prefer adding it next to the existing helpers.
