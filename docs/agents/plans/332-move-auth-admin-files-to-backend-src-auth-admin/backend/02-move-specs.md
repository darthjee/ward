# Move the specs

`git mv` the seven specs and fix their imports:

- `./support/...` becomes `../support/...`, and `./auth.controller.e2e-test-support.js` becomes `../auth.controller.e2e-test-support.js`.
- `../../src/auth/admin.service.js` becomes `../../../src/auth/admin/admin.service.js`.
- Every other `../../src/...` becomes `../../../src/...`.

In the shared support, only the `AdminService` import of `admin-service-setup.ts` changes, to `../../../src/auth/admin/admin.service.js`. `support/admin-review-e2e.ts` needs no change.

Then run all the checks listed in [backend.md](../backend.md) and compare with the baseline.

## Files to Change

All from `backend/tests/auth/` to `backend/tests/auth/admin/`:

- `admin.service.spec.ts`
- `admin.service.edit.spec.ts`
- `admin.service.recovery.spec.ts`
- `admin.controller.e2e-spec.ts`
- `admin.controller.review.e2e-spec.ts`
- `admin.controller.review.approve.e2e-spec.ts`
- `admin.controller.review.deny.e2e-spec.ts`

Edited in place:

- `backend/tests/auth/support/admin-service-setup.ts` — one import path
