# Split password-reset.service.spec.ts

`backend/src/auth/tests/password-reset.service.spec.ts` is 342 lines (28 static / 31 runtime
tests). Lines 1–41 build `userRepository` and `passwordResetTokenRepository` (via
`repoMock` from `tests/repo-mock.test-support.ts`), `eventEmitter`, `configService` (with
`FRONTEND_BASE_URL` = `http://localhost:3000`), `logger` and the `PasswordResetService`.

- `support/password-reset-service-setup.ts` (~50 lines): `export function setupPasswordResetService()`
  returning `{ service, userRepository, passwordResetTokenRepository, eventEmitter, configService, logger }`,
  mirroring `setupAuthService`. Used to avoid duplicating the 41-line setup.
- `password-reset.service.recover.spec.ts`: the `recover` block (~150 lines, 13 tests).
- `password-reset.service.spec.ts` keeps `issueToken` and `resetPassword` (~185 lines, 18 runtime
  tests). Keep the `describe.each` (denied/missing) with its bcrypt `hashSpy` and `afterEach`
  restore intact.

Keep the outer `describe('PasswordResetService')` in both files.

## Files to Change
- `backend/src/auth/tests/support/password-reset-service-setup.ts` — new; shared setup
- `backend/src/auth/tests/password-reset.service.spec.ts` — keep issueToken + resetPassword
- `backend/src/auth/tests/password-reset.service.recover.spec.ts` — new; recover block
