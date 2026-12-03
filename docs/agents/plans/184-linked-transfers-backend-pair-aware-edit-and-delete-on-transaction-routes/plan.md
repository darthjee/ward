# Plan: Linked transfers: backend pair-aware edit and delete on transaction routes

Issue: [184-linked-transfers-backend-pair-aware-edit-and-delete-on-transaction-routes.md](../../issues/184-linked-transfers-backend-pair-aware-edit-and-delete-on-transaction-routes.md)

## Overview

The existing `PATCH` and `DELETE <base>/accounts/:accountId/transactions/:transactionId.json`
routes become pair-aware for rows with a non-null `transfer_id`:

- `amount` is mirrored onto the counterpart.
- `date`, `description` and `notes` stay per side.
- A sign flip answers `400 TRANSFER_DIRECTION_FIXED`.
- A zero amount on a linked row answers `400 VALIDATION_FAILED`.
- A cleared counterpart blocks pair-wide operations with `409 TRANSFER_COUNTERPART_CLEARED`.
- `DELETE` removes both rows and the `bank_transfers` row.

Unlinked rows keep today's path byte for byte, with no new query. All code changes are in
`backend/`.

See [backend.md](backend.md) for the full plan.

## Review and documentation (outside the backend plan)

- `security` reviews the changed authorization and lock logic and the new user-input rules
  (sign and zero on linked rows) once `backend` finishes.
- `data-access` confirms the counterpart resolution stays owner-scoped and no response field
  changes.
- `cache` confirms there is no Navi change. The routes are writes, already `X-Skip-Cache`, and
  they already invalidate the whole owner prefix.
- Docs (`docs/agents/backend/routes/bank.md`, `docs/agents/modules/bank/transactions.md`,
  `docs/agents/modules/bank/reconciliation.md`) are updated by #187, not here.
