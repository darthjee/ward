# E2E and integration specs

**E2E** `transfer-links.e2e-spec.ts` (with `build-bank-test-app.ts`, `owner-matrix.ts`):
- Personal and organization contexts; non-member / other owner path → uniform 404; Ward `is_admin`
  sees nothing; role below `user` → uniform 403; `user` succeeds.
- Cross-owner counterpart → 422 `TRANSACTION_NOT_FOUND` (same body as a missing id).
- Each validation row 1–8 with exact status/code (and `reason`/`side` for `TRANSACTION_NOT_LINKABLE`).
- Link → mirrored PATCH works (#184) → unlink → PATCH no longer mirrors; delete still needs `admin`.
- Reconciliation states: cleared on either/both sides, open ticks — link and unlink succeed, ticks kept,
  pair rule (`TRANSFER_COUNTERPART_CLEARED`) applies after link.
- Unlink on archived account succeeds; link on archived path account → 409 `ACCOUNT_ARCHIVED`.
- Cache headers: both routes send `X-Skip-Cache`; owner prefix invalidated.

**Integration (real MySQL)** `transfer-links.integration-spec.ts`, modelled on
`bill-payments.integration-spec.ts` / `reconciliation.integration-spec.ts`:
- Concurrent A↔B and A↔C links → exactly one 201, the other 409 `already_linked`; one transfer row.
- Unlink concurrent with a mirrored PATCH / delete-both serialized by the transfer-row lock.
- Counterpart account archive concurrent with link is blocked by the share lock.

## Files to Change
- `backend/src/bank/tests/transfer-links.e2e-spec.ts` — new
- `backend/src/database/tests/integration/transfer-links.integration-spec.ts` — new
