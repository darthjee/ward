# Destination resolver, account locks and default descriptions
Add the destination-account resolver, an ascending-id share-lock helper, and the default description texts.

- **`TransferDestinationResolver`** (mirror `PayingAccountResolver`): `resolve(owner, id, currency, manager?)`.
  - Builds `where = { ...accountOwnerWhere(owner), id, type: In(['regular','debt','investment']), archivedAt: IsNull() }`, which covers the same owner and the allowed types.
  - With a manager, it uses `findOne` with `lock: { mode: 'pessimistic_read' }`.
  - Not found (missing, other owner, `provider_expense`, archived) → `accountNotFoundInBody()` (422 `ACCOUNT_NOT_FOUND`).
  - Currency differs from the source → `currencyMismatch()`.
  - The same-account check (`destination_account_id === source id` → `transferSameAccount()`) runs **before** the resolver, so it answers 422 `TRANSFER_SAME_ACCOUNT` and not `ACCOUNT_NOT_FOUND`.
- **Lock helper:** `lockTransferAccounts(manager, owner, sourceId, destinationId)`.
  - Share-locks (`pessimistic_read`) both accounts with owner-scoped `findOne`s in **ascending id order** and returns `{ source, destination }`.
  - The writer then re-checks the rules under the locks:
    - source missing → uniform 404;
    - source archived → `accountArchived()` (409);
    - destination missing or archived → `accountNotFoundInBody()` (422).
  - One option is to have the resolver take the manager for the destination leg and order the two calls by id.
- **Default descriptions:** `transferDescriptions(sourceName, destinationName)` returns `{ source: 'Transfer to <destination>', destination: 'Transfer from <source>' }`.
  - The account name is cut by code points so that the whole text fits in `DESCRIPTION_MAX_LENGTH` (255).
  - This is a new helper next to `payment-description.ts`, because `paymentDescription` truncates around a suffix, not a prefix.

Unit specs:
- Resolver: one test per 422 case, the currency mismatch, and the lock mode passed with a manager.
- Lock helper: ids are recorded in ascending order for both A→B and B→A, using a fake manager.
- Descriptions: a short name, and a long multi-byte name truncated to exactly 255 code points.

## Files to Change
- `backend/src/bank/transfer-destination.resolver.ts` — new resolver.
- `backend/src/bank/transfer-locks.ts` — new ascending-id, owner-scoped `pessimistic_read` lock helper.
- `backend/src/bank/transfer-description.ts` — new default-description helper.
- `backend/src/bank/tests/transfer-destination.resolver.spec.ts`, `backend/src/bank/tests/transfer-locks.spec.ts`, `backend/src/bank/tests/transfer-description.spec.ts` — new specs.
