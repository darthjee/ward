# Split admin.service.spec.ts

`backend/src/auth/tests/admin.service.spec.ts` is 493 lines (31 static / 41 runtime tests).
Lines 1–58 hold a local `UserRepoMock`/`userRepoMock()` and a `beforeEach` building the
doubles (`userRepository`, `authService`, `passwordResetService`, `mailService`,
`userUpdateService`, `tokenService`) and the `AdminService`.

Extract that setup into a new support file, then split the spec in three by behavior:

- `support/admin-service-setup.ts` (~70 lines):
  - `export type AdminUserRepoMock = { find: jest.Mock; findOneBy: jest.Mock; update: jest.Mock }`
  - `export interface AdminServiceDoubles { userRepository; authService: { assertAvailableForUpdate }; passwordResetService: { issueToken }; mailService: { sendEmailTemplate }; userUpdateService: { applyUserUpdate }; tokenService: { revokeUserTokens } }`
  - `export function createAdminServiceDoubles(): AdminServiceDoubles`
  - `export function buildAdminService(doubles, overrides?: { userUpdateService?: UserUpdateService }): AdminService`.
    The override covers the `editUser` race case, which currently rebuilds the service with a
    real `new UserUpdateService(userRepository)`.
- `admin.service.spec.ts` keeps `searchUsers`, `approveUser`, `denyUser` (~205 lines, 23 runtime tests).
- `admin.service.recovery.spec.ts`: `generateRecoveryLink`, `sendRecoveryEmail` (~125 lines, 7 tests).
- `admin.service.edit.spec.ts`: `editUser` (~170 lines, 11 tests).

Keep each block's local constants (`pending`/`approved`, `callerId`/`target`, `user`) inside the
moved block. Keep the outer `describe('AdminService')` in every file.

## Files to Change
- `backend/src/auth/tests/support/admin-service-setup.ts` — new; shared doubles + service builder
- `backend/src/auth/tests/admin.service.spec.ts` — keep search/approve/deny, use the support file
- `backend/src/auth/tests/admin.service.recovery.spec.ts` — new; recovery link/email blocks
- `backend/src/auth/tests/admin.service.edit.spec.ts` — new; editUser block
