# Move the 13 tests/auth/support files

Move every file in `backend/tests/auth/support/` to `backend/tests/support/auth/` with `git mv`.
Keep each file name, except `authorization-request.service.test-support.ts`, which becomes
`authorization-request.service.ts`. Update only the paths in each moved file's own relative
imports (for example `'../repo-mock.test-support.js'` becomes `'./repo-mock.js'` once that file
moves). Do not edit any other content. Keep the `.js` extension on every relative path.

## Files to Change
- `backend/tests/auth/support/account-service-setup.ts` — moved to `backend/tests/support/auth/account-service-setup.ts`
- `backend/tests/auth/support/admin-review-e2e.ts` — moved to `backend/tests/support/auth/admin-review-e2e.ts`
- `backend/tests/auth/support/admin-service-setup.ts` — moved to `backend/tests/support/auth/admin-service-setup.ts`
- `backend/tests/auth/support/auth-requests.ts` — moved to `backend/tests/support/auth/auth-requests.ts`
- `backend/tests/auth/support/auth-service-setup.ts` — moved to `backend/tests/support/auth/auth-service-setup.ts`
- `backend/tests/auth/support/authorization-request.service.test-support.ts` — moved and renamed to `backend/tests/support/auth/authorization-request.service.ts`
- `backend/tests/auth/support/build-auth-test-app.ts` — moved to `backend/tests/support/auth/build-auth-test-app.ts`
- `backend/tests/auth/support/error-body.ts` — moved to `backend/tests/support/auth/error-body.ts`
- `backend/tests/auth/support/in-memory-organization-repos.ts` — moved to `backend/tests/support/auth/in-memory-organization-repos.ts`
- `backend/tests/auth/support/in-memory-repo.ts` — moved to `backend/tests/support/auth/in-memory-repo.ts`
- `backend/tests/auth/support/in-memory-session-lookup.ts` — moved to `backend/tests/support/auth/in-memory-session-lookup.ts`
- `backend/tests/auth/support/password-reset-service-setup.ts` — moved to `backend/tests/support/auth/password-reset-service-setup.ts`
- `backend/tests/auth/support/refresh-token-rows.ts` — moved to `backend/tests/support/auth/refresh-token-rows.ts`

After the moves, `backend/tests/auth/support/` must be empty and removed.
