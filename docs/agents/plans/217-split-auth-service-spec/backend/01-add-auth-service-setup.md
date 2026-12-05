# Add setupAuthService helper
Create `backend/src/auth/tests/support/auth-service-setup.ts`, extracting the top-level
`beforeEach` and `buildService()` of `auth.service.spec.ts` (lines 21-44 and 59-82), following
`backend/src/bank/tests/support/account-service-setup.ts`.

- Export `interface AuthServiceSetupOptions { /** ... */ requireApproval?: boolean }`.
- Export `function setupAuthService(options: AuthServiceSetupOptions = {})` with full JSDoc
  (`@param {AuthServiceSetupOptions} [options] - ...`, `@returns {object} ...`, note that every
  double is fresh on each call).
- Body: build `userRepository = repoMock<User>()`, `refreshTokenRepository =
  repoMock<RefreshToken>()`, the `tokenService` double with exactly the current default
  `jest.fn` implementations (`issueTokens`/`rotateTokens` resolving `{ user, accessToken:
  'signed-access-token', refreshToken: 'new-refresh-token' }`, `hashToken` returning
  `` `hashed:${token}` `` — the logout test depends on it, `revokeToken`/`revokeUserTokens`
  resolving `undefined`), `eventEmitter = { emit: jest.fn() }`, `passwordResetService = {
  recover: jest.fn(), resetPassword: jest.fn() }`, and
  `new UserApprovalConfig(options.requireApproval ?? false)`.
- Construct `new AuthService(userRepository as never, refreshTokenRepository as never,
  tokenService as unknown as TokenService, eventEmitter as unknown as EventEmitter2,
  passwordResetService as unknown as PasswordResetService, userApprovalConfig)`.
- Return `{ service, userRepository, refreshTokenRepository, tokenService, eventEmitter,
  passwordResetService }`. Prefer exporting a named type for the `tokenService` double (or rely
  on inference via `ReturnType<typeof setupAuthService>`) so spec files can type their `let`
  variables without duplicating the shape.
- Imports (all `.js`): `EventEmitter2` from `@nestjs/event-emitter`; `AuthService` from
  `../../auth.service.js`; `RefreshToken` from `../../entities/refresh-token.entity.js`; `User`
  from `../../entities/user.entity.js`; `PasswordResetService` from
  `../../password-reset.service.js`; `TokenService` from `../../token.service.js`;
  `UserApprovalConfig` from `../../user-approval.config.js`; `repoMock`, `RepoMock` from
  `../repo-mock.test-support.js`.

## Files to Change
- `backend/src/auth/tests/support/auth-service-setup.ts` — new shared `AuthService` unit-spec setup.
