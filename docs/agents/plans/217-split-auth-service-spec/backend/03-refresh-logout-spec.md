# Create refresh-logout spec
Create `backend/src/auth/tests/auth.service.refresh-logout.spec.ts` with an outer
`describe('AuthService', ...)` containing the `refresh` and `logout` blocks moved verbatim
(original lines 360-543 and 544-571).

- `let service`, `userRepository`, `refreshTokenRepository`, `tokenService`, set in a top-level
  `beforeEach` via `({ service, userRepository, refreshTokenRepository, tokenService } =
  setupAuthService());`.
- Move `activeToken`, `stubExpiredRefreshToken()` and `stubRevokedRefreshToken()` (original lines
  46-57) into this file, unchanged, as file-local helpers inside the outer `describe` (they close
  over `refreshTokenRepository`). They have a single consumer, so they stay local.
- Imports: `UnauthorizedException` (`@nestjs/common`); `IsNull` (`typeorm`); `AuthService`
  (`../auth.service.js`); `RevokedReason` (and `RefreshToken` type if needed)
  (`../entities/refresh-token.entity.js`); `User`, `UserStatus` (`../entities/user.entity.js`);
  `setupAuthService` (`./support/auth-service-setup.js`); `RepoMock` type if needed.
- Expected runtime tests: 22 (refresh 18 incl. the 4-row `describe.each`, logout 4 incl. the
  3-row `it.each`).

## Files to Change
- `backend/src/auth/tests/auth.service.refresh-logout.spec.ts` — new spec with refresh/logout and the refresh-token fixture/stubs.
