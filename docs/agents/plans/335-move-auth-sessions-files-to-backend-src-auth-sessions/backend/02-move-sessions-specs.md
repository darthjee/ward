# Move the sessions specs
`git mv` the eight specs into `backend/tests/auth/sessions/`, then rewrite the relative imports.

For the six specs coming from `backend/tests/auth/`:

- `../../src/…` becomes `../../../src/…`
- `./repo-mock.test-support.js`, `./auth.controller.e2e-test-support.js` and `./support/…` become
  `../…`

The two integration specs come from `backend/tests/auth/integration/`, at the same depth, so only
their service import changes. Their `../../database/integration/test-data-source.js` import stays.

In all of them, the services are now at `src/auth/sessions/<name>.service.js`.

`auth.service.refresh-logout.spec.ts` stays at the root (it tests the root `auth.service.ts`), and
so do `auth.controller.session-gate`, `user-status`, `guard` and the other cross-concern specs.

Then run every check listed in [backend.md](../backend.md#ci-checks) and compare the counts with
the baseline.

## Files to Change
- `backend/tests/auth/token.service.spec.ts` → `backend/tests/auth/sessions/token.service.spec.ts` — move, fix imports
- `backend/tests/auth/session.service.spec.ts` → `backend/tests/auth/sessions/session.service.spec.ts` — move, fix imports
- `backend/tests/auth/session-status.service.spec.ts` → `backend/tests/auth/sessions/session-status.service.spec.ts` — move, fix imports
- `backend/tests/auth/auth.controller.refresh-logout.e2e-spec.ts` → `backend/tests/auth/sessions/auth.controller.refresh-logout.e2e-spec.ts` — move, fix imports
- `backend/tests/auth/auth.controller.refresh-logout.account-status.e2e-spec.ts` → `backend/tests/auth/sessions/auth.controller.refresh-logout.account-status.e2e-spec.ts` — move, fix imports
- `backend/tests/auth/auth.controller.refresh-status.e2e-spec.ts` → `backend/tests/auth/sessions/auth.controller.refresh-status.e2e-spec.ts` — move, fix imports
- `backend/tests/auth/integration/session.service.integration-spec.ts` → `backend/tests/auth/sessions/session.service.integration-spec.ts` — move, fix service import
- `backend/tests/auth/integration/token-rotation.integration-spec.ts` → `backend/tests/auth/sessions/token-rotation.integration-spec.ts` — move, fix service import
- `backend/tests/auth/auth.controller.spec.ts` — import of `SessionStatusService`
- `backend/tests/auth/admin/admin.controller.review.deny.e2e-spec.ts` — import of `TokenService`
- `backend/tests/auth/device-authorization/authorization-request.service.test-support.ts` — import of `TokenService`
- `backend/tests/auth/support/auth-service-setup.ts` — import of `TokenService`
- `backend/tests/auth/support/admin-service-setup.ts` — import of `TokenService`
- `backend/tests/auth/support/in-memory-repo.ts` — comment: `tests/auth/integration/token-rotation…` becomes `tests/auth/sessions/token-rotation…`
