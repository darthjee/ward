# Rename the specs into reconciliations/

Create `backend/tests/bank/reconciliations/` and `git mv` each of the 14 specs into it, with no
content change, so review shows pure renames. Commit this on its own (as #279 and #282 did) so the
rename and the content edits are reviewable separately.

```bash
cd backend/tests/bank
mkdir reconciliations
git mv reconciliation-balance.spec.ts reconciliation-bounds.e2e-spec.ts \
  reconciliation-conflicts.spec.ts reconciliation-dtos.spec.ts \
  reconciliation-eligibility.spec.ts reconciliation-lifecycle.e2e-spec.ts \
  reconciliation-response.spec.ts reconciliation-ticks.e2e-spec.ts \
  reconciliation.service.finish.spec.ts reconciliation.service.spec.ts \
  reconciliation.service.tick.spec.ts reconciliations.access.e2e-spec.ts \
  reconciliations.controller.spec.ts reconciliations.e2e-spec.ts reconciliations/
```

No other file moves. Files are not renamed, split, merged or deleted.

## Files to Change
- `backend/tests/bank/reconciliation-balance.spec.ts` → `backend/tests/bank/reconciliations/reconciliation-balance.spec.ts`
- `backend/tests/bank/reconciliation-bounds.e2e-spec.ts` → `backend/tests/bank/reconciliations/reconciliation-bounds.e2e-spec.ts`
- `backend/tests/bank/reconciliation-conflicts.spec.ts` → `backend/tests/bank/reconciliations/reconciliation-conflicts.spec.ts`
- `backend/tests/bank/reconciliation-dtos.spec.ts` → `backend/tests/bank/reconciliations/reconciliation-dtos.spec.ts`
- `backend/tests/bank/reconciliation-eligibility.spec.ts` → `backend/tests/bank/reconciliations/reconciliation-eligibility.spec.ts`
- `backend/tests/bank/reconciliation-lifecycle.e2e-spec.ts` → `backend/tests/bank/reconciliations/reconciliation-lifecycle.e2e-spec.ts`
- `backend/tests/bank/reconciliation-response.spec.ts` → `backend/tests/bank/reconciliations/reconciliation-response.spec.ts`
- `backend/tests/bank/reconciliation-ticks.e2e-spec.ts` → `backend/tests/bank/reconciliations/reconciliation-ticks.e2e-spec.ts`
- `backend/tests/bank/reconciliation.service.finish.spec.ts` → `backend/tests/bank/reconciliations/reconciliation.service.finish.spec.ts`
- `backend/tests/bank/reconciliation.service.spec.ts` → `backend/tests/bank/reconciliations/reconciliation.service.spec.ts`
- `backend/tests/bank/reconciliation.service.tick.spec.ts` → `backend/tests/bank/reconciliations/reconciliation.service.tick.spec.ts`
- `backend/tests/bank/reconciliations.access.e2e-spec.ts` → `backend/tests/bank/reconciliations/reconciliations.access.e2e-spec.ts`
- `backend/tests/bank/reconciliations.controller.spec.ts` → `backend/tests/bank/reconciliations/reconciliations.controller.spec.ts`
- `backend/tests/bank/reconciliations.e2e-spec.ts` → `backend/tests/bank/reconciliations/reconciliations.e2e-spec.ts`
