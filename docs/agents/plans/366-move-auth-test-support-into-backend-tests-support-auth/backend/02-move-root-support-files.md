# Move the 5 tests/auth root support files

Move the five `*test-support.ts` files at the root of `backend/tests/auth/` into
`backend/tests/support/auth/` with `git mv`, dropping the suffix. Rules:

- Change only the file name and the paths in each file's own relative imports. The five files go
  one folder deeper, so `'../../src/…'` becomes `'../../../src/…'`, and any `'./support/X.js'` or
  `'../support/X.js'` reference points at the new location of `X`.
- Do not edit any other content and leave no re-export at the old path.

## Files to Change
- `backend/tests/auth/auth.controller.e2e-test-support.ts` — moved and renamed to `backend/tests/support/auth/auth.controller.e2e.ts`
- `backend/tests/auth/authorization-request.controller.e2e-test-support.ts` — moved and renamed to `backend/tests/support/auth/authorization-request.controller.e2e.ts`
- `backend/tests/auth/organization.controller.e2e-test-support.ts` — moved and renamed to `backend/tests/support/auth/organization.controller.e2e.ts`
- `backend/tests/auth/owner-scoped.e2e-test-support.ts` — moved and renamed to `backend/tests/support/auth/owner-scoped.e2e.ts`
- `backend/tests/auth/repo-mock.test-support.ts` — moved and renamed to `backend/tests/support/auth/repo-mock.ts`

Check `backend/tests/auth/` after this step: no `*test-support.ts` file may remain at its root.
