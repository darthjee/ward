# Split accounts

**Current file.** `accounts.e2e-spec.ts` is 451 lines with 98 tests. It has no local helpers, so it needs no support file.

**Split along the existing describes, then delete the original file:**

| File | Contents | Est. lines | Tests |
|---|---|---|---|
| `accounts.owner-context.e2e-spec.ts` | owner context: 4 `it`s plus the uniform-404 describe (48). Takes `ACCOUNT_ROUTES` and the local `Method` type with it. | ~135 | 52 |
| `accounts.create.e2e-spec.ts` | create, plus name uniqueness, plus `TODAY` | ~130 | 25 |
| `accounts.list.e2e-spec.ts` | list and detail, plus `account_number` masking | ~95 | 5 |
| `accounts.update.e2e-spec.ts` | update, plus archive and delete | ~115 | 12 |
| `accounts.caching.e2e-spec.ts` | caching | ~72 | 4 |

That adds up to 98. Merging caching into the list file (~140 lines) is also acceptable.

**Every new file repeats** the imports, the 5 `jest.mock` lines (including the reconciliation mock) and the `beforeAll` / `afterAll` setup.

No test depends on state from another describe. The fixed names ('Clash Bank', 'Shared Name', 'Zeta', 'alpha', 'Middle') are safe in fresh apps.

## Files to Change

- `backend/src/bank/tests/accounts.e2e-spec.ts`: deleted, replaced by the five files below.
- `backend/src/bank/tests/accounts.owner-context.e2e-spec.ts` (new)
- `backend/src/bank/tests/accounts.create.e2e-spec.ts` (new)
- `backend/src/bank/tests/accounts.list.e2e-spec.ts` (new)
- `backend/src/bank/tests/accounts.update.e2e-spec.ts` (new)
- `backend/src/bank/tests/accounts.caching.e2e-spec.ts` (new)
