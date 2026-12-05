# Create login-register spec
Create `backend/src/auth/tests/auth.service.login-register.spec.ts` with an outer
`describe('AuthService', ...)` containing the `login`, `register` and `assertAvailableForUpdate`
blocks moved verbatim (original lines 84-203, 217-330, 331-359), in that order.

- `let service`, `userRepository`, `tokenService`, `eventEmitter` (only what these blocks use),
  set in a top-level `beforeEach` via
  `({ service, userRepository, tokenService, eventEmitter } = setupAuthService());`.
- The single body change — test `stores the user as pending when approval is required`
  (original lines 267-274): replace
  `userApprovalConfig = new UserApprovalConfig(true); service = buildService();` with
  `({ service, userRepository } = setupAuthService({ requireApproval: true }));`. Optionally
  re-apply `userRepository.findOne.mockResolvedValue(null);` right after for clarity (the fresh
  `repoMock().findOne` resolves `undefined`, which is the same "no existing user" path). Test name
  and assertion unchanged.
- Imports (`.js` for relative): `ConflictException`, `ForbiddenException`, `HttpException`,
  `UnauthorizedException` from `@nestjs/common`; `bcrypt`; `ErrorCodes`
  (`../../core/error-codes.js`); `AuthService`, `USER_DENIED_MESSAGE` (`../auth.service.js`);
  `User`, `UserStatus` (`../entities/user.entity.js`); `setupAuthService`
  (`./support/auth-service-setup.js`); `RepoMock` type if needed for `userRepository`. Drop
  anything unused (lint).
- Expected runtime tests: 21 (login 10, register 8, assertAvailableForUpdate 3).

## Files to Change
- `backend/src/auth/tests/auth.service.login-register.spec.ts` — new spec with login/register/assertAvailableForUpdate.
