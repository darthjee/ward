# Collect the shipped facts

Before editing any doc, dispatch the `backend` and `frontend` agents in parallel, read-only, to
produce a fact sheet of the shipped behaviour (kept in the conversation or the scratchpad, never
committed). Compare each point of #86's body against it; the docs follow the code.

Backend (`backend/src/bank/`): `transfers.controller.ts`, `transfer.service.ts`,
`transfer.writer.ts`, `transfer-body.ts`, `transfer-description.ts`,
`transfer-destination.resolver.ts`, `transfer-pair.writer.ts`, `transfer-pair-guards.ts`,
`transfer-conflicts.ts`, `transfer-locks.ts`, `transfer-counterpart.query.ts`,
`transfer-response.ts`, `transaction.writer.ts`, `core/error-codes.ts`, the `Transfer` entity
and the migration. Confirm:

- create route: body fields and bounds, automatic descriptions, success status and shape,
  every error (status + code) and check order, min role, `@CachePolicy`, invalidation;
- the destination rules (same owner, no `provider_expense`, archived destination status/code,
  currency mismatch);
- the pair-aware PATCH / DELETE: mirrored amount, sign flip (`TRANSFER_DIRECTION_FIXED`?),
  independent date / description / notes, delete-both, `TRANSFER_COUNTERPART_CLEARED`,
  `ACCOUNT_ARCHIVED` on either side, `FOR UPDATE` lock order, `CONCURRENT_UPDATE`;
- the `transfer` response field shape and where it appears (ledger rows, create / update
  responses);
- the batched counterpart query;
- the table / FK / index (`ON DELETE RESTRICT`).

Frontend (`frontend/assets/js/components/resources/bank/common/transfers/` and the ledger
row components): `TransferForm.jsx` (entry point, fields, destination list, errors),
`TransferMarker.jsx` (⇄ marker, archived suffix, link target), `canTransfer.js`, the In / Out
read-only toggle, amount hint, pair locks, delete-both confirmation, error messages,
`useCan` gating.

## Files to Change

- None (exploration only).
