# Create recovery spec, delete the original, verify
Create `backend/src/auth/tests/auth.service.recovery.spec.ts` with an outer
`describe('AuthService', ...)` containing `recover` (original lines 204-216, including its
leading comment) and `resetPassword` (original lines 572-611, including its leading comment),
moved verbatim.

- `let service`, `passwordResetService`, `tokenService`, set in a top-level `beforeEach` via
  `({ service, passwordResetService, tokenService } = setupAuthService());`.
- Imports: `BadRequestException` (`@nestjs/common`); `AuthService` (`../auth.service.js`);
  `RevokedReason` (`../entities/refresh-token.entity.js`); `setupAuthService`
  (`./support/auth-service-setup.js`).
- Expected runtime tests: 4.

Then delete `backend/src/auth/tests/auth.service.spec.ts`.

Verify:
- `docker-compose run --rm ward_tests yarn jest src/auth/tests/auth.service.login-register.spec.ts src/auth/tests/auth.service.refresh-logout.spec.ts src/auth/tests/auth.service.recovery.spec.ts --verbose`
  — totals sum to the pre-change runtime total (expected 47) and every test name from the
  pre-change `--verbose` output is present.
- `yarn coverage`, `yarn lint`, `yarn typecheck`, `yarn test:integration` (all through
  `docker-compose run --rm ward_tests`) are green.
- Report the static `it()` count and the runtime count in the PR.

## Files to Change
- `backend/src/auth/tests/auth.service.recovery.spec.ts` — new spec with recover/resetPassword.
- `backend/src/auth/tests/auth.service.spec.ts` — deleted.
