# Rename the specs into provider-bills/

Create `backend/tests/bank/provider-bills/` and `git mv` each of the 7 specs into it, with no
content change, so review shows pure renames. Commit this on its own (as #279 did) so the
rename and the content edits are reviewable separately.

```bash
cd backend/tests/bank
mkdir provider-bills
git mv provider-bill-dtos.spec.ts provider-bill.resolver.spec.ts provider-bill.schedule.spec.ts \
  provider-bills-summary.query.spec.ts provider-bills.e2e-spec.ts \
  provider-bills.not-found.e2e-spec.ts provider-bills.update.e2e-spec.ts provider-bills/
```

No other file moves. Files are not renamed, split, merged or deleted.

## Files to Change
- `backend/tests/bank/provider-bill-dtos.spec.ts` → `backend/tests/bank/provider-bills/provider-bill-dtos.spec.ts`
- `backend/tests/bank/provider-bill.resolver.spec.ts` → `backend/tests/bank/provider-bills/provider-bill.resolver.spec.ts`
- `backend/tests/bank/provider-bill.schedule.spec.ts` → `backend/tests/bank/provider-bills/provider-bill.schedule.spec.ts`
- `backend/tests/bank/provider-bills-summary.query.spec.ts` → `backend/tests/bank/provider-bills/provider-bills-summary.query.spec.ts`
- `backend/tests/bank/provider-bills.e2e-spec.ts` → `backend/tests/bank/provider-bills/provider-bills.e2e-spec.ts`
- `backend/tests/bank/provider-bills.not-found.e2e-spec.ts` → `backend/tests/bank/provider-bills/provider-bills.not-found.e2e-spec.ts`
- `backend/tests/bank/provider-bills.update.e2e-spec.ts` → `backend/tests/bank/provider-bills/provider-bills.update.e2e-spec.ts`
